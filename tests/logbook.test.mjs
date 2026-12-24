import test from "node:test";
import assert from "node:assert/strict";
import { template, timed, clockLabel } from "../web/src/logbook.ts";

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
