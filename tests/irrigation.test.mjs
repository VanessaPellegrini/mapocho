import assert from "node:assert/strict";
import test from "node:test";
import { readRecords, supply } from "../web/src/irrigation.ts";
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
