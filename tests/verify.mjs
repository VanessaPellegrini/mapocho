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
const disputed = rows.find((r) => r.id === "05700010031010300000000");
assert.equal(disputed.supply, "bajo");
assert.equal(disputed.source, "rio maipo 3a seccion");
assert.ok(disputed.gapMeters > 40000);
assert.equal(disputed.station, null);
assert.equal(rows.filter((r) => r.reportedStopAt).length, 20);
assert.equal(rows.filter((r) => r.parent === "mapocho").length, 24);
assert.equal(
  inventory(monitoring, canals, "2026-12-24").filter((r) => r.station).length,
  0,
);
for (const [day, count] of [
  ["2026-12-22", 3],
  ["2026-12-23", 2],
]) {
  assert.equal(
    inventory(monitoring, canals, day).filter((r) => r.station).length,
    count,
  );
}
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
assert.equal(plan.query.links.length, 144);
assert.equal(plan.release, basin.release);
assert.equal(plan.query.sources.length, 3);
assert.equal(routingPlan(basin, first, descendants).query.links.length, 19);
assert.throws(() => run(JSON.stringify(plan.query)));
assert.ok(JSON.stringify(plan).length < 65536);
assert.equal(downstream.bajo, "open");
assert.equal(downstream.molina, undefined);
assert.equal(downstream.maipo, undefined);
for (const c of basin.canals) {
  const included = ["sf", "mapocho", "bajo"].includes(c.supply);
  assert.equal(downstream[c.id], included ? "unknown" : undefined, c.name);
  assert.equal(trace(c.id, true)[c.supply], "unknown", c.name);
  if (!included) {
    assert.equal(trace(c.id, true).sf, undefined);
    continue;
  }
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
assert.equal(blank.edges.length, 144);
assert.equal(canals.filter((c) => downstream[c.id]).length, 142);
assert.equal(
  canals.filter((c) => downstream[c.id] && c.supply === "mapocho").length,
  87,
);
assert.equal(
  canals.filter((c) => downstream[c.id] && !descendants[c.id]).length,
  122,
);
for (const start of ["sf", "maipo"]) {
  const full = routingPlan(basin, start, trace(start, false));
  assert.ok(JSON.stringify(full, null, 2).length < 262144);
  const q = full.query;
  Object.assign(q, { seconds: 60, steps: 10 });
  for (const source of q.sources)
    Object.assign(source, { m3_s: 1, kg_s: 0.01, pulse: [0, 1] });
  const seen = new Set();
  for (const edge of q.links) {
    Object.assign(edge, {
      lag: 1,
      allocation: seen.has(edge.from) ? { share: 0.01 } : "remainder",
      closed: [],
    });
    seen.add(edge.from);
  }
  const runAll = JSON.parse(run(JSON.stringify(q)));
  assert.equal(Object.keys(runAll.nodes).length, full.reaches.length);
  assert.ok(Math.abs(runAll.balance.error.kg) < 1e-9);
}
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
    .filter((c) => closed.get(c.id)?.status === "closed")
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
  "144 links checked, 20 interrupted, 122 other canals retained, partial closure and missing-time cases passed",
);

import { profile } from "../web/src/incident.ts";
assert.equal(profile(corridor, 100), null);
assert.equal(profile([...corridor, [0, 0]], basin.step), null);
const actual = profile(corridor, basin.step);
assert.ok(actual.total > 205000 && actual.total < 206000);
const intakeData = JSON.parse(readFileSync("web/public/data/irrigation.json"));
assert.equal(intakeData.network, basin.release);
for (const station of actual.stops.filter((s) => s.intake)) {
  const intake = intakeData.intakes.find((i) => i.id === station.intake);
  assert.deepEqual(station.point, intake.point);
  assert.equal(station.name.toUpperCase(), intake.name);
  assert.ok(
    Math.hypot(
      station.point[0] - corridor[station.index][0],
      station.point[1] - corridor[station.index][1],
    ) *
      basin.step <
      50,
  );
}
const trip = JSON.parse(
  run(
    JSON.stringify({
      kind: "journey",
      at_min: 540,
      duration_min: 190,
      lag_min: 0,
      sectors: actual.stops.map((s) => ({
        meters: s.meters,
        slow: 0.8,
        fast: 1,
      })),
    }),
  ),
);
assert.equal(trip.stops.length, 8);
assert.ok(trip.stops[1][0] < 540 && trip.stops[1][1] > 540);
assert.ok(
  trip.stops.every(([a, b], i) => a < b && (!i || a > trip.stops[i - 1][0])),
);
console.log("Incident route and CIREN landmarks verified", actual.total);
