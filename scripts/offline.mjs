import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const root = "web/dist/";
const read = (path) => readFileSync(root + path);
const basin = JSON.parse(read("data/basin.json"));
const irrigation = JSON.parse(read("data/irrigation.json"));
const context = JSON.parse(read("data/context.json"));
if (basin.release !== irrigation.network || basin.release !== context.release)
  throw Error("Mixed network releases");
const { width, height, west, north, step } = basin;
if (read("data/height.bin").length !== width * height * 2)
  throw Error("Incomplete terrain grid");
const files = [
  "index.html",
  "river.svg",
  "data/basin.json",
  "data/irrigation.json",
  "data/height.bin",
  "data/context.json",
  "app.webmanifest",
  ...readdirSync(root + "assets")
    .sort()
    .map((path) => "assets/" + path),
];
function describe(path) {
  const data = read(path);
  const integrity =
    "sha256-" + createHash("sha256").update(data).digest("base64");
  return [path, { bytes: data.length, integrity }];
}
function tilePath(key) {
  if (!/^\d+-\d+$/.test(key)) throw Error("Invalid context tile");
  return "data/tiles/" + key + ".json";
}
const manifest = {
  network: basin.release,
  inventory: irrigation.version,
  catalog: basin.generated,
  grid: {
    crs: "EPSG:32719",
    width,
    height,
    step,
    west,
    north,
    east: west + (width - 1) * step,
    south: north - (height - 1) * step,
  },
  attribution: [
    "© OpenStreetMap contributors (ODbL)",
    "Terrain Tiles (Terrarium)",
    "CNR",
    "CIREN",
    "DGA",
    "SMA",
    "ACHIPIA",
  ],
  core: Object.fromEntries(files.map(describe)),
  tiles: Object.fromEntries(context.tiles.map(tilePath).map(describe)),
};
const template = readFileSync("scripts/service-worker.js", "utf8");
const build = createHash("sha256")
  .update(JSON.stringify(manifest))
  .update(template)
  .digest("hex")
  .slice(0, 20);
writeFileSync(root + "snapshot.json", JSON.stringify({ ...manifest, build }));
manifest.core["snapshot.json"] = describe("snapshot.json")[1];
writeFileSync(
  root + "sw.js",
  template
    .replace(
      "BUILD_FILES",
      JSON.stringify({ core: manifest.core, tiles: manifest.tiles }),
    )
    .replace("BUILD_RELEASE", build),
);
