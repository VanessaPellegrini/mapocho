import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { routingPlan, route, graph, pathQuery } from "../web/src/model.ts";
import { inventory, evidence } from "../web/src/monitoring.ts";
import init, { run } from "../web/src/wasm/mapocho.js";
await init({ module_or_path: readFileSync("web/src/wasm/mapocho_bg.wasm") });
const basin = JSON.parse(readFileSync("web/public/data/basin.json"));
const corridor = route(basin.rivers);
assert.ok(corridor.length > 500);
const flight = route(basin.rivers, basin.inspection.sites[2].point);
const distance = flight
  .slice(1)
  .reduce(
    (length, [x, y], i) =>
      length + Math.hypot(x - flight[i][0], y - flight[i][1]),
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

assert.ok(flight.length > corridor.length);
assert.deepEqual(flight.at(-1), corridor.at(-1));
assert.ok(
  Math.hypot(
    ...flight[0].map((x, i) => x - basin.inspection.sites[2].point[i]),
  ) < 1,
);
assert.equal(trace("dolores", false)["sf-upper"], undefined);
assert.equal(trace("dolores", false).bajo, "open");
assert.equal(trace("sf", true).dolores, "open");
const { monitoring, canals } = basin;
const rows = inventory(monitoring, canals, monitoring.date);
assert.equal(rows.filter((r) => r.station).length, 3);
assert.equal(rows.filter((r) => r.reportedStopAt).length, 20);
assert.equal(rows.filter((r) => r.parent === "mapocho").length, 24);
assert.equal(
  inventory(monitoring, canals, monitoring.issued).filter((r) => r.station)
    .length,
  0,
);
const first = monitoring.cessation.canal;
const descendants = trace(first, false);
assert.equal(Object.keys(descendants).length, 20);
for (const reach of canals) {
  const value = evidence(monitoring, canals, reach.id, monitoring.date);
  assert.equal(!!value.cessation, !!descendants[reach.id]);
  if (descendants[reach.id] === "unknown") assert.equal(value.code, undefined);
}
assert.equal(Object.keys(monitoring.stations).length, 4);
const downstream = trace("sf", false);
const plan = routingPlan(basin, "sf", downstream);
assert.equal(plan.query.links.length, 89);
assert.equal(plan.release, basin.release);
assert.equal(plan.query.sources.length, 3);
assert.equal(routingPlan(basin, first, descendants).query.links.length, 19);
assert.throws(() => run(JSON.stringify(plan.query)));
assert.ok(JSON.stringify(plan).length < 65536);
assert.equal(downstream.bajo, "open");
assert.equal(downstream.molina, undefined);
assert.equal(downstream.maipo, undefined);
for (const c of basin.canals) {
  assert.equal(downstream[c.id], "unknown", c.name);
  assert.equal(trace(c.id, true).sf, "unknown", c.name);
  const query = pathQuery(basin.canals, basin.release, c.id, true);
  const report = JSON.parse(run(JSON.stringify(query)));
  assert.equal(report.truncated, false);
  const source = report.steps.find((step) => step.path[0] === "sf");
  assert.equal(source.path.at(-1), c.id);
  assert.equal(source.path.includes("molina"), false);
  assert.deepEqual(source.intervals, []);
  assert.equal(report.steps[0].control, c.id);
}
console.log(
  "Route",
  flight.length,
  "vertices,",
  Math.round((distance * basin.step) / 1000),
  "km,",
  basin.canals.length,
  "canals, release",
  basin.release,
);
