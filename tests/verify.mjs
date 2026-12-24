import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { route, graph } from "../web/src/model.ts";
import init, { run } from "../web/src/wasm/mapocho.js";
await init({ module_or_path: readFileSync("web/src/wasm/mapocho_bg.wasm") });
const basin = JSON.parse(readFileSync("web/public/data/basin.json"));
const corridor = route(basin.rivers);
assert.ok(corridor.length > 500);
const distance = corridor
  .slice(1)
  .reduce(
    (length, [x, y], i) =>
      length + Math.hypot(x - corridor[i][0], y - corridor[i][1]),
    0,
  );
const trace = (start, upstream) =>
  JSON.parse(
    run(
      JSON.stringify({
        kind: "trace",
        start,
        upstream,
        links: graph(basin.canals),
      }),
    ),
  );
const downstream = trace("sf", false);
assert.equal(downstream.bajo, "open");
assert.equal(downstream.molina, undefined);
assert.equal(downstream.maipo, undefined);
for (const c of basin.canals) {
  assert.equal(downstream[c.id], "unknown", c.name);
  assert.equal(trace(c.id, true).sf, "unknown", c.name);
}
console.log(
  "Route",
  corridor.length,
  "vertices,",
  Math.round((distance * basin.step) / 1000),
  "km,",
  basin.canals.length,
  "canals, release",
  basin.release,
);
