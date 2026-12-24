"""Run against a disposable, isolated PostgreSQL/PostGIS instance."""
import concurrent.futures
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import uuid

DB = "postgis/postgis:17-3.5"
BASE = Path("web/dist/data/basin.json")
RELEASE = json.loads(BASE.read_text())["release"]
PRIVATE = "private-test-note"
ROOT = "api/community"
SUBMIT = ROOT + "/submissions"
REVIEW = ROOT + "/review"
DECIDE = ROOT + "/decisions"
PUBLIC = ROOT + "/published?release=" + RELEASE + "&reach=mapocho&date=2026-12-01"


def docker(*args, **opts):
    return subprocess.check_output(["docker", *args], text=True, **opts).strip()


def sql(statement, *variables):
    return docker("exec", "-i", container, "psql", "-U", "postgres", "-XAtq",
                  "-v", "ON_ERROR_STOP=1", *variables, input=statement)


def invite(role, origin):
    return sql(Path("server/invite.sql").read_text(),
               "-v", "role=" + role, "-v", "origin=" + origin).split("|")


def api(path, token=None, data=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    payload = None if data is None else json.dumps(data).encode()
    try:
        with urlopen(Request(base + path, payload, headers), timeout=5) as res:
            if path.startswith(ROOT):
                assert "no-store" in res.headers["Cache-Control"]
            return res.status, json.load(res)
    except HTTPError as error:
        return error.code, None


def draft(**overrides):
    return dict({"request": str(uuid.uuid4()), "release": RELEASE, "reach": "mapocho",
                 "date": "2026-12-01", "category": "color", "note": PRIVATE}, **overrides)


def decision(key, revision=0, action="approve", reason="reviewed", category="color"):
    return dict(id=key, revision=revision, action=action, reason=reason, category=category)


def wait_until(predicate):
    for _ in range(160):
        if predicate():
            return
        time.sleep(0.2)
    raise TimeoutError("Service did not become ready")


def ready():
    if process.poll() is not None:
        raise RuntimeError("Explorer exited")
    try:
        return api("api/release")[0] == 200
    except URLError:
        return False


def start():
    global process
    process = subprocess.Popen(["target/debug/explorer"], env=env)
    wait_until(ready)


def stop():
    process.terminate()
    process.wait(timeout=10)


def setUpModule():
    global container, base, env, contributor, researcher, moderator, admin
    password = secrets.token_hex(32)
    service = secrets.token_hex(32)
    container = docker("run", "--rm", "-d", "--platform", "linux/amd64",
                       "--tmpfs", "/var/lib/postgresql/data", "-e", "POSTGRES_PASSWORD",
                       "-e", "MAPOCHO_SERVICE_PASSWORD", "-p", "127.0.0.1::5432", DB,
                       env={**os.environ, "POSTGRES_PASSWORD": password, "MAPOCHO_SERVICE_PASSWORD": service})
    unittest.addModuleCleanup(docker, "stop", container)
    wait_until(lambda: subprocess.run(["docker", "exec", container, "pg_isready",
               "-h", "127.0.0.1", "-U", "postgres"], stdout=subprocess.DEVNULL).returncode == 0)
    migration = Path("server/community.sql").read_text()
    sql(migration)
    sql(migration)
    contributor, researcher, moderator, admin = [
        invite(role, origin)[1] for role, origin in [
            ("contributor", "community"), ("researcher", "university"),
            ("moderator", "organization"), ("administrator", "organization")]]
    port = docker("port", container, "5432/tcp").split(":")[-1]
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        address = "127.0.0.1:" + str(listener.getsockname()[1])
    base = "http://" + address + "/"
    env = {**os.environ, "MAPOCHO_LISTEN": address,
           "MAPOCHO_REVIEW_DB": f"postgresql://mapocho_service:{service}@127.0.0.1:{port}/postgres"}
    start()
    unittest.addModuleCleanup(stop)


class Community(unittest.TestCase):
    def submit(self, body, token=None):
        status, result = api(SUBMIT, token or contributor, body)
        self.assertEqual(status, 200)
        return result["id"]

    def test_permission_and_input_boundary(self):
        self.assertEqual(api(SUBMIT, None, draft())[0], 401)
        self.assertEqual(api(REVIEW, "invalid")[0], 401)
        for token in [researcher, contributor]:
            self.assertEqual(api(REVIEW, token)[0], 403)
            self.assertEqual(api(DECIDE, token, decision(str(uuid.uuid4())))[0], 403)
        for invalid in [dict(date="2026-12-32"), dict(reach="unknown"), dict(category="safe"),
                        dict(request="bad"), dict(note="x"*1001), dict(date="2026-11-01")]:
            self.assertEqual(api(SUBMIT, contributor, draft(**invalid))[0], 400)
        self.assertEqual(api(SUBMIT, contributor, draft(release="stale"))[0],409)
        self.assertEqual(api(SUBMIT, contributor, draft(owner="forbidden"))[0],422)
        identity, key = invite("contributor", "community")
        self.assertEqual(api(ROOT + "/me", key)[1]["role"], "contributor")
        sql("UPDATE review.account SET revoked=true WHERE id=:'identity'", "-v", "identity=" + identity)
        self.assertEqual(api(ROOT + "/me", key)[0], 401)

    def test_private_review_history_and_restart(self):
        body = draft()
        key = self.submit(body)
        self.assertEqual(self.submit(body),key)
        self.assertEqual(api(SUBMIT, contributor, dict(body, note="other"))[0],409)
        self.assertNotIn(key, str(api(PUBLIC)[1]))
        mine=api(ROOT+"/mine",contributor)[1]
        self.assertEqual(next(r["status"] for r in mine if r["id"]==key),"pending")
        self.assertNotIn(key,str(api(ROOT+"/mine",researcher)[1]))
        self.assertNotIn(PRIVATE,str(mine))
        queue = api(REVIEW, moderator)[1]
        self.assertEqual(next(r["note"] for r in queue if r["id"] == key), PRIVATE)
        self.assertEqual(api(DECIDE, moderator, dict(decision(key),note=PRIVATE))[0],422)
        change = decision(key)
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            statuses = list(pool.map(lambda _: api(DECIDE, moderator, change)[0], range(2)))
        self.assertEqual(sorted(statuses), [200,409])
        stop()
        start()
        rows = api(PUBLIC)[1]
        row = next(r for r in rows if r["id"] == key)
        self.assertEqual(row["origin"], "community")
        self.assertEqual(row["revision"], 1)
        self.assertNotIn(PRIVATE, str(rows))
        self.assertNotIn("actor",str(rows))
        self.assertNotIn("note",str(rows))
        self.assertNotIn(key,str(api(PUBLIC.replace("12-01","12-02"))[1]))
        self.assertEqual(api(PUBLIC.replace(RELEASE,"old"))[0],409)
        self.assertEqual(api(DECIDE, moderator, decision(key,1,"correct","misclassified","odor"))[0],200)
        self.assertEqual(api(DECIDE, admin, decision(key,2,"withdraw","reviewed","debris"))[0],400)
        self.assertEqual(api(DECIDE, admin, decision(key,2,"withdraw","unreliable","debris"))[0],200)
        journal=api(PUBLIC.replace("published","changes"))[1]
        removed=next(r for r in journal if r["id"]==key)
        self.assertEqual(removed["action"],"withdraw")
        self.assertEqual(removed["category"],"odor")
        self.assertEqual(api(DECIDE, moderator, decision(key,3,"approve"))[0],409)
        self.assertNotIn(key, str(api(PUBLIC)[1]))
        history = api(ROOT + "/history/" + key)[1]
        self.assertEqual([r["action"] for r in history], ["approve","correct","withdraw"])
        self.assertEqual(history[1]["category"], "odor")
        self.assertNotIn(PRIVATE, str(history))
        self.assertEqual(sql("SELECT count(*) FROM review.submission WHERE id=:'id' AND note IS NOT NULL", "-v","id="+key),"0")

    def test_reject_and_prevent_self_approval(self):
        key=self.submit(draft(), moderator)
        self.assertEqual(api(DECIDE, moderator, decision(key))[0],403)
        self.assertEqual(api(DECIDE, admin, decision(key,0,"reject","insufficient"))[0],200)
        self.assertEqual(api(ROOT+"/history/"+key)[0],404)
        self.assertNotIn(key,str(api(PUBLIC)[1]))
        self.assertNotIn(key,str(api(REVIEW,admin)[1]))
        self.assertEqual(api(DECIDE,admin,decision(key,1))[0],409)

    def test_spatial_release(self):
        count=sql("SELECT count(*) FROM review.reach WHERE ST_SRID(shape)=32719 AND ST_IsValid(shape)")
        data=json.loads(BASE.read_text())
        self.assertEqual(int(count),len(data["rivers"])+len(data["canals"]))
        self.assertTrue(api("api/release")[1]["community"])
        self.assertIn("/api/community/published",api("api/openapi.json")[1]["paths"])

    def test_write_quota_and_pages(self):
        _,token=invite("researcher","laboratory")
        first=draft()
        self.submit(first,token)
        for _ in range(49):
            self.submit(draft(),token)
        self.assertEqual(api(SUBMIT,token,draft())[0],429)
        self.assertEqual(api(SUBMIT,token,first)[0],200)
        self.assertEqual(len(api(ROOT+"/mine",token)[1]),50)
        page=api(REVIEW,moderator)[1]
        self.assertEqual(len(page),50)
        second=api(REVIEW+"?after="+page[-1]["id"],moderator)[1]
        self.assertFalse(set(r["id"] for r in page).intersection(r["id"] for r in second))

    @unittest.skipUnless(os.environ.get("COMMUNITY_BROWSER"),"Browser suite not requested")
    def test_ui(self):
        subprocess.run(["node","tests/community.mjs"],check=True,env={
                **os.environ,"MAPOCHO_URL":base,"TEST_CONTRIBUTOR":contributor,"TEST_MODERATOR":moderator})


if __name__ == "__main__":
    unittest.main()
