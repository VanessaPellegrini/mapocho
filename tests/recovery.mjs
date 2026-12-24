import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  cpSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { chromium } from "playwright";

function fixture(dir, release) {
  const root = join(dir, "web/dist");
  mkdirSync(join(root, "assets"), { recursive: true });
  mkdirSync(join(root, "data/tiles"), { recursive: true });
  const data = {
    "index.html": "Map " + release,
    "app.webmanifest": "{}",
    "river.svg": "<svg/>",
    "assets/site.js": "void 0",
    "data/basin.json": JSON.stringify({
      release,
      generated: "2026-12-24",
      width: 1,
      height: 1,
      west: 200000,
      north: 6300000,
      step: 200,
    }),
    "data/irrigation.json": JSON.stringify({
      network: release,
      version: "inventory",
    }),
    "data/height.bin": Buffer.from([0, 0]),
    "data/context.json": JSON.stringify({ release, tiles: ["1-2"] }),
    "data/tiles/1-2.json": JSON.stringify([release]),
  };
  for (const [name, value] of Object.entries(data))
    writeFileSync(join(root, name), value);
  execFileSync(process.execPath, ["scripts/offline.mjs"], { cwd: dir });
  const files = new Map(
    Object.keys(data).map((name) => [name, readFileSync(join(root, name))]),
  );
  files.set("sw.js", readFileSync(join(root, "sw.js")));
  files.set("snapshot.json", readFileSync(join(root, "snapshot.json")));
  return files;
}
function serve(files, req, res) {
  const path = req.url.slice("/app/".length);
  const payload = files.get(path || "index.html");
  if (payload === undefined) return res.writeHead(404).end();
  res.writeHead(200, {
    "Content-Type": path.endsWith(".js") ? "text/javascript" : "text/plain",
    "Cache-Control": "no-cache",
  });
  res.end(payload);
}
async function update(page) {
  return page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
    const next = reg.installing ?? reg.waiting;
    if (!next) return "redundant";
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("Worker update timeout")),
        7000,
      );
      const finish = () => {
        if (!["installed", "redundant"].includes(next.state)) return;
        clearTimeout(timer);
        resolve(next.state);
      };
      next.addEventListener("statechange", finish);
      finish();
    });
  });
}
async function verify(browser, base, first, second, replace) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  await page.evaluate(() =>
    navigator.serviceWorker
      .register("./sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => true),
  );
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const bad = new Map(second);
  bad.delete("data/height.bin");
  replace(bad);
  assert.equal(await update(page), "redundant", "incomplete update must fail");
  bad.set("data/height.bin", Buffer.from([1, 2]));
  assert.equal(
    await update(page),
    "redundant",
    "an incorrect tile of the same length must fail",
  );
  const corrupt = await page.evaluate(() =>
    fetch("./data/tiles/1-2.json").then(
      (r) => r.ok,
      () => false,
    ),
  );
  assert.equal(corrupt, false, "lazy tiles must agree with the installed map");
  replace(first);
  assert.deepEqual(
    await page.evaluate(() =>
      fetch("./data/tiles/1-2.json").then((r) => r.json()),
    ),
    ["A"],
  );
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.locator("body").innerText(), "Map A");
  assert.deepEqual(
    await page.evaluate(() =>
      fetch("./data/tiles/1-2.json").then((r) => r.json()),
    ),
    ["A"],
  );
  assert.equal(
    await page.evaluate(() =>
      fetch("./snapshot.json")
        .then((r) => r.json())
        .then((s) => s.network),
    ),
    "A",
  );
  await context.setOffline(false);
  replace(second);
  assert.equal(await update(page), "installed");
  assert.equal(
    await page.evaluate(() =>
      fetch("./data/basin.json")
        .then((r) => r.json())
        .then((s) => s.release),
    ),
    "A",
  );
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto(base);
  await reopened.waitForFunction(
    () => navigator.serviceWorker.controller?.state === "activated",
  );
  await context.setOffline(true);
  await reopened.reload();
  assert.equal(await reopened.locator("body").innerText(), "Map B");
  assert.equal(
    await reopened.evaluate(() =>
      fetch("./data/tiles/1-2.json").then(
        (r) => r.ok,
        () => false,
      ),
    ),
    false,
  );
  await context.close();
}
const dir = mkdtempDisposableSync(join(tmpdir(), "mapocho-recovery-"));
try {
  cpSync("scripts", join(dir.path, "scripts"), { recursive: true });
  const first = fixture(dir.path, "A"),
    second = fixture(dir.path, "B");
  const data = join(dir.path, "web/dist/data");
  const check = () =>
    execFileSync(process.execPath, ["scripts/offline.mjs"], {
      cwd: dir.path,
      stdio: "pipe",
    });
  writeFileSync(join(data, "height.bin"), "");
  assert.throws(check, /Incomplete terrain grid/);
  writeFileSync(join(data, "height.bin"), second.get("data/height.bin"));
  writeFileSync(join(data, "context.json"), first.get("data/context.json"));
  assert.throws(check, /Mixed network releases/);
  let current = first;
  const server = createServer((req, res) => serve(current, req, res));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    await verify(
      browser,
      "http://127.0.0.1:" + server.address().port + "/app/",
      first,
      second,
      (files) => {
        current = files;
      },
    );
    console.log(
      "Chrome retained A offline across incomplete and mixed updates, then activated B.",
    );
  } finally {
    await browser.close();
    server.close();
  }
} finally {
  dir.remove();
}
