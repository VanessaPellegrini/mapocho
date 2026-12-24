import { downstreamTemplate, timed, passages } from "../web/src/logbook.ts";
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

const rootQuery = pathQuery(canals, basin.release, "sf", false);
const blank = downstreamTemplate(rootQuery, downstream, monitoring.date);
assert.equal(blank.edges.length, 89);
const log = structuredClone(blank);
log.window = [560, 570];
log.revision = "local";
for (const edge of log.edges) {
  edge.travel = [10, 10];
  edge.source = "synthetic";
}
const mercedes = log.edges.find((e) => e.to === first);
const entry = (action, start, end) => ({
  start,
  end,
  action,
  source: "example",
});
mercedes.records.push(entry("closed", 570, 581));
const lo = monitoring.stations.LAG.canal;
log.edges
  .find((e) => e.to === lo)
  .records.push(entry("open", 570, 583), entry("closed", 574, 580));
const assess = () => {
  const query = timed(log, blank, rootQuery);
  return passages(blank, JSON.parse(run(JSON.stringify(query))));
};
const closed = assess();
assert.deepEqual(
  canals
    .filter((c) => closed.get(c.id).status === "closed")
    .map((c) => c.id)
    .sort(),
  Object.keys(descendants).sort(),
);
assert.equal(closed.get(lo).status, "conflict");
assert.equal(closed.get(monitoring.stations.EBA.canal).status, "unknown");
mercedes.records = [entry("open", 570, 575), entry("closed", 575, 581)];
const split = assess();
assert.equal(split.get(first).status, "partial");
const child = canals.find((c) => c.parent === first);
assert.deepEqual(split.get(child.id).steps.at(-1).intervals, [
  [580, 584, "unknown"],
]);
mercedes.records = [entry("order", 570, 581)];
assert.equal(assess().get(first).status, "unknown");
log.edges.find((e) => e.to === "mapocho").travel = null;
mercedes.records = [entry("closed", 570, 581)];
assert.equal(assess().get(first).status, "unknown");
console.log(
  "89 links checked, 20 interrupted, 67 other canals retained, partial closure and missing-time cases passed",
);
