import test from "node:test";
import assert from "node:assert/strict";
import {
  template,
  timed,
  clockLabel,
  downstreamTemplate,
  passages,
} from "../web/src/logbook.ts";

const route = {
  release: "v",
  start: "c",
  upstream: true,
  links: [
    { from: "r", to: "b", control: "b" },
    { from: "b", to: "c", control: "c" },
    { from: "r", to: "x", control: "x" },
  ],
};
const date = "2026-12-21";
const source = template(route, ["r", "b", "c"], date);
function file() {
  const log = structuredClone(source);
  log.revision = "private-log";
  log.window = [620, 630];
  log.edges[1].travel = [10, 20];
  log.edges[1].source = "gauging";
  log.edges[1].records.push({
    start: 600,
    end: 615,
    action: "open",
    source: "hydro",
  });
  return log;
}
test("A logbook only adds evidence to the selected physical path", () => {
  assert.equal(source.edges.length, 2);
  assert.equal(source.revision, "");
  assert.throws(() => timed(source, source, route));
  const result = timed(file(), source, route);
  assert.equal(result.start, "c");
  assert.equal(result.upstream, true);
  assert.equal(result.links[0].control, "b");
  assert.equal(result.links[1].records[0].action, "open");
  assert.equal(result.links[0].travel, null);
  assert.equal(result.links.length, 2);
  assert.equal(route.links[1].records, undefined);
});
test("Wrong release, day, order, travel evidence or passage times are rejected", () => {
  for (const delta of [
    { date: "2026-12-22" },
    { release: "other" },
    { upstream: false },
    { start: "r" },
    { revision: " " },
    { window: [10, 9] },
    { window: [-1, 0] },
    { window: [0, 1440] },
    { window: [0, 0.2] },
    { edges: [] },
    { edges: file().edges.reverse() },
  ])
    assert.throws(() => timed({ ...file(), ...delta }, source, route));
  for (const delta of [
    { source: "" },
    { to: "x" },
    { from: "q" },
    { travel: [1, -1] },
    { travel: [2, 1] },
    { records: [{}] },
  ]) {
    const log = file();
    Object.assign(log.edges[1], delta);
    assert.throws(() => timed(log, source, route));
  }
});
test("An event requires a source and an explicit interval at a control", () => {
  for (const delta of [
    { source: "" },
    { start: 615 },
    { end: 1441 },
    { action: "assumed" },
  ]) {
    const log = file();
    Object.assign(log.edges[1].records[0], delta);
    assert.throws(() => timed(log, source, route));
  }
  const log = file();
  log.edges[1].records[0].action = "order";
  assert.equal(timed(log, source, route).links[1].records[0].action, "order");
  const river = { ...route, links: [{ from: "b", to: "c", control: null }] };
  const selected = template(river, ["b", "c"], date);
  const only = { ...log, edges: log.edges.slice(1) };
  assert.throws(() => timed(only, selected, river));
});
test("Propagated times retain the day offset", () => {
  assert.equal(clockLabel(-1), "23:59 (−1 d)");
  assert.equal(clockLabel(1445), "00:05 (+1 d)");
  assert.equal(clockLabel(601), "10:01");
});

const region = {
  ...route,
  start: "r",
  upstream: false,
  links: [
    ...route.links,
    { from: "other", to: "r", control: null },
    { from: "x", to: "off", control: "off" },
  ],
};
const scope = { r: "open", b: "unknown", c: "unknown", x: "unknown" };
const blank = () => downstreamTemplate(region, scope, date);
test("Downstream templates preserve link identities without upstream inflows or unrelated links", () => {
  const full = blank();
  assert.deepEqual(
    full.edges.map((edge) => edge.to),
    ["b", "c", "x"],
  );
  assert.ok(
    full.edges.every((edge) => edge.travel === null && !edge.records.length),
  );
  const data = { ...full, window: [590, 610], revision: "local" };
  const query = timed(data, full, region);
  assert.equal(query.links.length, 3);
  assert.throws(() => timed({ ...data, date: "2026-12-20" }, full, region));
  const changed = structuredClone(data);
  changed.edges[1].control = "other";
  assert.throws(() => timed(changed, full, region));
  assert.throws(() => downstreamTemplate(route, scope, date));
});
test("A cyclic, disconnected or rejoining network cannot use a unique parent summary", () => {
  for (const extra of [
    { from: "x", to: "c" },
    { from: "c", to: "r" },
  ]) {
    assert.throws(() =>
      downstreamTemplate(
        { ...region, links: [...region.links, extra] },
        scope,
        date,
      ),
    );
  }
  assert.throws(() =>
    downstreamTemplate(region, { ...scope, isolated: "unknown" }, date),
  );
});
const segment = (link, states) => ({
  link,
  intervals: states.map((s, i) => [600 + i, 600 + i, s]),
  sources: ["field"],
});
function report(...steps) {
  return { steps, cycles: 0, truncated: false };
}
test("An upstream stop explains every unevaluated child without asserting a gate state there", () => {
  const b = segment(0, ["closed"]),
    x = segment(2, ["open"]);
  const result = passages(blank(), report(b, x));
  assert.equal(result.get("b").status, "closed");
  assert.equal(result.get("c").status, "closed");
  assert.deepEqual(result.get("c").steps, [b]);
  assert.deepEqual(result.get("c").blockedAt, "b");
  assert.equal(result.get("x").status, "open");
  assert.equal(result.get("r").status, "origin");
});
test("Earlier conflicts, missing times and partial windows survive later open controls", () => {
  for (const [states, status] of [
    [["closed", "open"], "partial"],
    [["unknown", "open"], "unknown"],
    [["conflict", "closed"], "conflict"],
    [[], "unknown"],
    [["open"], "open"],
  ]) {
    const result = passages(
      blank(),
      report(segment(0, states), segment(2, ["open"]), segment(1, ["open"])),
    );
    assert.equal(result.get("c").status, status);
    assert.equal(result.get("c").steps.length, 2);
  }
});
test("Omitted paths and truncated calculations cannot become closures", () => {
  const full = report(
    segment(0, ["open"]),
    segment(1, ["open"]),
    segment(2, ["unknown"]),
  );
  assert.throws(() => passages(blank(), { ...full, truncated: true }));
  assert.throws(() => passages(blank(), { ...full, cycles: 1 }));
  assert.throws(() => passages(blank(), report(segment(0, ["unknown"]))));
});
