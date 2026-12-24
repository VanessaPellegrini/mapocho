"""Operate the optional local review database from the project root."""
import argparse
import os
from pathlib import Path
import secrets
import subprocess
from uuid import UUID

PROJECT = Path(__file__).resolve().parents[1]
HOME = Path(os.getenv("MAPOCHO_HOME", Path.home()/".local/share/mapocho")).resolve()
COMPOSE = ["docker", "compose", "-f", "compose.review.yaml"]


def private(path):
    if path.is_symlink() or path.stat().st_uid != os.getuid() or path.stat().st_mode & 0o077:
        raise SystemExit(f"Private owner-only file required: {path}")


def save(path, value):
    with path.open("x") as handle:
        handle.write(value)


def configure(_):
    HOME.mkdir(mode=0o700, parents=True, exist_ok=True)
    private(HOME)
    for name in ["db-admin", "db-service"]:
        path = HOME/name
        if not path.exists():
            save(path, secrets.token_hex(32))
        private(path)


def password():
    private(HOME)
    path = HOME/"db-service"
    private(path)
    return path.read_text().strip()


def sql(statement, *variables):
    command = COMPOSE + ["exec", "-T", "-e", "MAPOCHO_SERVICE_PASSWORD",
                         "database", "psql", "-U", "postgres", "-XAtq",
                         "-v", "ON_ERROR_STOP=1", *variables]
    return subprocess.check_output(command, input=statement, text=True,
        env={**os.environ, "MAPOCHO_SERVICE_PASSWORD": password()}).strip()


def init(args):
    configure(args)
    subprocess.run(COMPOSE + ["up", "-d", "--wait"], check=True)
    sql(Path("server/community.sql").read_text())


def invite(args):
    result = sql(Path("server/invite.sql").read_text(),
                 "-v", "role=" + args.role, "-v", "origin=" + args.origin)
    identity, token = result.split("|")
    path = HOME / f"{args.role}-{UUID(identity)}.key"
    save(path, token)
    print(path)


def revoke(args):
    result = sql("UPDATE review.account SET revoked=true WHERE id=:'id' RETURNING id",
                 "-v", "id=" + str(args.id))
    if not result:
        raise SystemExit("Account not found")


def serve(_):
    url = f"postgresql://mapocho_service:{password()}@127.0.0.1:4184/postgres"
    program = "target/debug/explorer"
    os.execve(program, [program], {**os.environ, "MAPOCHO_REVIEW_DB": url})


def parse():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(required=True)
    for fn in [configure, init, serve]:
        commands.add_parser(fn.__name__).set_defaults(run=fn)
    new = commands.add_parser("invite")
    new.set_defaults(run=invite)
    new.add_argument("role", choices=["contributor", "researcher", "moderator", "administrator"])
    new.add_argument("origin", choices=["community", "university", "operator", "agency", "organization", "laboratory"])
    remove = commands.add_parser("revoke")
    remove.set_defaults(run=revoke)
    remove.add_argument("id", type=UUID)
    return parser.parse_args()


if __name__ == "__main__":
    if HOME == PROJECT or PROJECT in HOME.parents:
        raise SystemExit("Keep credentials outside the project")
    os.umask(0o077)
    os.chdir(PROJECT)
    os.environ["MAPOCHO_HOME"] = str(HOME)
    args = parse()
    args.run(args)
