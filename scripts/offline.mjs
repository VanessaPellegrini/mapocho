import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const root = "web/dist/";
const files = [
  "index.html",
  "river.svg",
  "data/basin.json",
  "data/irrigation.json",
  "data/height.bin",
  "data/context.json",
  "app.webmanifest",
  ...readdirSync(root + "assets").map((path) => "assets/" + path),
];
const version = createHash("sha256");
for (const path of files) version.update(readFileSync(root + path));
const template = readFileSync("scripts/service-worker.js", "utf8");
const release = version.update(template).digest("hex").slice(0, 20);
writeFileSync(
  root + "sw.js",
  template
    .replace("BUILD_FILES", JSON.stringify(files))
    .replace("BUILD_RELEASE", release),
);
