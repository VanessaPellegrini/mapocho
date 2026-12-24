import assert from "node:assert/strict";
import test from "node:test";
import {
  summarize,
  canalDeliveries,
  highlightedAreas,
  branchAreas,
  branchInventory,
  compatible,
  readRecords,
  supply,
} from "../web/src/irrigation.ts";
const inventory = { version: "v1", zones: [{ id: 7 }, { id: 9 }] };
const basin = { release: "b1", canals: [{ id: "east" }, { id: "west" }] };
const day = "2026-12-20";
const link = {
  area: 7,
  canal: "east",
  from: "2026-12-18",
  until: "2026-12-21",
  source: "https://example.org/link",
};
const delivery = {
  ...link,
  from: day,
  until: day,
  kind: "delivered",
  source: "https://example.org/water",
};
const parse = (records, extra = {}) =>
  readRecords(
    { version: "v1", release: "b1", records, ...extra },
    inventory,
    basin,
  );
const connection = { ...link, kind: "connection" };
test("Inventory alone cannot establish supply or infer from neighboring fields", () => {
  assert.deepEqual(supply([], 7, day), []);
  const data = parse([connection, delivery]);
  assert.deepEqual(supply(data, 9, day), []);
  assert.deepEqual(supply(data, 7, "2026-12-22"), []);
  assert.equal(supply(data, 7, "2026-12-18")[0].status, "unknown");
  assert.equal(supply(data, 7, "2026-12-21")[0].status, "unknown");
  assert.equal(supply(data, 7, day)[0].status, "delivered");
});
test("Keep contradictory delivery records per route. Require a separate service link", () => {
  const denied = {
    ...delivery,
    kind: "withheld",
    source: "https://example.org/other",
  };
  const other = [connection, denied].map((r) => ({ ...r, canal: "west" }));
  const result = supply(
    parse([connection, delivery, denied, ...other]),
    7,
    day,
  );
  assert.deepEqual(
    result.map((r) => r.status),
    ["conflict", "withheld"],
  );
  assert.equal(result[0].records.length, 3);
  assert.throws(() => parse([delivery]));
  assert.throws(() => parse([connection, { ...delivery, canal: "west" }]));
  assert.throws(() =>
    parse([
      connection,
      { ...delivery, from: "2026-12-17", until: "2026-12-17" },
    ]),
  );
});
test("Reject stale releases, arbitrary attributes and malformed or unsafe rows atomically", () => {
  for (const extra of [
    { version: "old" },
    { release: "old" },
    { records: null },
  ])
    assert.throws(() => parse([connection], extra));
  for (const patch of [
    { area: 2 },
    { canal: "fake" },
    { kind: "verified" },
    { owner: "person" },
    { source: "javascript:bad" },
    { source: "https://foo:bar@example.com" },
    { from: "2026-02-30" },
    { until: "2026-01-01" },
  ])
    assert.throws(() => parse([connection, { ...connection, ...patch }]));
  assert.throws(() =>
    parse([connection, { ...delivery, until: "2026-12-21" }]),
  );
});

test("Downstream service counts a zone once and keeps evidence per supplying canal", () => {
  const denial = { ...delivery, kind: "withheld" };
  const second = [connection, denial].map((r) => ({ ...r, canal: "west" }));
  const records = parse([connection, connection, delivery, denial, ...second]);
  const result = branchAreas(records, { east: "unknown", west: "open" }, day);
  assert.equal(result.size, 1);
  assert.equal(result.get(7).length, 2);
  assert.deepEqual(
    result.get(7).map((r) => r.status),
    ["conflict", "withheld"],
  );
  assert.equal(result.get(7)[0].records.length, 4);
  assert.equal(branchAreas(records, { east: "unknown" }, day).get(7).length, 1);
  assert.equal(branchAreas(records, { east: "closed" }, day).size, 0);
  assert.equal(branchAreas(records, {}, day).size, 0);
  assert.equal(branchAreas(records, { west: "open" }, "2026-12-22").size, 0);
  assert.equal(
    branchAreas(records, { west: "unknown" }, "2026-12-19").get(7)[0].status,
    "unknown",
  );
});
test("Works on the chosen branch retain disagreements while excluding them from markers", () => {
  const works = [
    { canal: "east", flags: [] },
    { canal: "west", flags: [] },
    { canal: "east", flags: ["distance"] },
    { canal: "east", flags: ["name"] },
  ];
  const result = branchInventory(
    { ...inventory, works },
    [],
    { east: "unknown" },
    day,
  );
  assert.deepEqual(result.sites, [works[0]]);
  assert.deepEqual(result.review, [works[2], works[3]]);
  assert.equal(result.areas.size, 0);
  assert.equal(
    branchInventory(undefined, [], { east: "open" }, day).sites.length,
    0,
  );
});
test("An incompatible or incomplete work inventory must not overlay an active network", () => {
  const sample = { ...inventory, works: [], network: "b1" };
  assert.equal(compatible(sample, "b1", null), true);
  assert.equal(compatible(sample, "b2", "v1"), false);
  assert.equal(compatible(sample, "b1", "old"), false);
  assert.equal(compatible({ ...sample, works: undefined }, "b1", null), false);
});
test("Show gate counts and dated service gaps per canal, including unlocated observations", () => {
  const works = [
    { canal: "east", kind: "Compuerta", flags: ["name"] },
    { canal: "west", kind: "Compuerta", flags: [] },
    { canal: "east", kind: "Puente", flags: [] },
  ];
  const view = branchInventory(
    { ...inventory, works },
    parse([connection, delivery, connection]),
    { east: "unknown", west: "open" },
    day,
  );
  const summary = summarize(view, [...basin.canals, { id: "other" }]);
  assert.equal(summary.gates, 2);
  assert.equal(summary.total, 3);
  assert.equal(summary.channels.length, 2);
  assert.deepEqual(
    summary.channels.map((x) => [x.works, x.gates, x.pending, x.areas]),
    [
      [2, 1, 1, 1],
      [1, 1, 0, 0],
    ],
  );
});

test("Each supplying canal keeps its own delivery verdict and evidence by area", () => {
  const west = { ...connection, canal: "west" };
  const rows = parse([
    connection,
    delivery,
    { ...delivery, kind: "withheld" },
    west,
    { ...delivery, canal: "west" },
    { ...connection, area: 9 },
  ]);
  const areas = branchAreas(rows, { east: "unknown", west: "unknown" }, day);
  const result = canalDeliveries(areas);
  assert.deepEqual(
    result.get("east").map((r) => [r.area, r.status]),
    [
      [7, "conflict"],
      [9, "unknown"],
    ],
  );
  assert.deepEqual(
    result.get("west").map((r) => [r.area, r.status]),
    [[7, "delivered"]],
  );
  assert.equal(result.get("east")[0].records.length, 3);
  assert.equal(
    canalDeliveries(branchAreas(rows, { east: "unknown" }, day)).has("west"),
    false,
  );
});
test("A map filter outlines only documented areas and counts a shared area once", () => {
  const rows = parse([
    connection,
    { ...connection, canal: "west" },
    { ...connection, area: 9 },
  ]);
  const active = branchAreas(rows, { east: "unknown", west: "unknown" }, day);
  assert.deepEqual([...highlightedAreas(active, [{ id: "west" }])], [7]);
  assert.deepEqual(
    [...highlightedAreas(active, [{ id: "east" }, { id: "west" }])],
    [7, 9],
  );
  assert.equal(highlightedAreas(active, []).size, 0);
  assert.equal(
    highlightedAreas(branchAreas(rows, { east: "unknown" }, "2026-12-22"), [
      { id: "east" },
    ]).size,
    0,
  );
});
