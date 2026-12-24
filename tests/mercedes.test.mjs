import test from "node:test";
import assert from "node:assert/strict";
import {
  extent,
  intakeRecord,
  mercedesRoot,
  routes,
} from "../web/src/mercedes.ts";

const root = {
  id: "05753010001100000000000",
  parent: "mapocho",
  name: "Las Mercedes",
  lines: [
    [
      [1, 1],
      [2, 1],
    ],
    [
      [8, 1],
      [9, 1],
    ],
  ],
};
const side = {
  id: "side",
  parent: root.id,
  name: "Branch",
  lines: [
    [
      [2, 1],
      [2, 4],
    ],
  ],
};
const child = {
  id: "child",
  parent: side.id,
  name: "Secondary",
  lines: [
    [
      [2, 4],
      [3, 4],
    ],
  ],
};
const other = { id: "other", parent: "maipo", name: root.name };
const canals = [other, root, side, child];
const steps = [root, side, child].map((_, i) => ({
  path: ["mapocho", root.id, side.id, child.id].slice(0, i + 2),
}));
const report = {
  steps: [...steps, { path: ["mapocho", "different"] }],
  cycles: 0,
  truncated: false,
};

test("keep the Las Mercedes lineage and secondary branches, never a namesake or unrelated canal", () => {
  const rows = routes(canals, report);
  assert.deepEqual(
    rows.map((r) => r.canal.id),
    [mercedesRoot, "side", "child"],
  );
  assert.deepEqual(rows[2].step.path, ["mapocho", root.id, "side", "child"]);
  assert.equal(routes(canals, { ...report, truncated: true }), null);
  assert.equal(routes(canals, { ...report, cycles: 1 }), null);
  assert.equal(routes(canals, { ...report, steps: [] }), null);
  assert.equal(routes([other, side, child], report), null);
});
test("report only straight-line displacement to mapped vertices, without stitching pieces", () => {
  const point = extent(root, [1, 1], 200);
  assert.deepEqual(point, { point: [9, 1], meters: 1600 });
  assert.equal(extent(side, [2, 1], 200).meters, 600);
  assert.equal(extent({ ...root, lines: [] }, [1, 1], 200), null);
});
test("distinguish the day of reported closure from water measurements and operating times", () => {
  assert.equal(intakeRecord("2026-12-04").copper, "5,65");
  assert.equal(intakeRecord("2026-12-18"), undefined);
  assert.equal(intakeRecord("2026-12-19"), undefined);
  assert.equal(intakeRecord("2026-12-20").copper, "5,92");
  assert.equal(intakeRecord("2026-12-21"), undefined);
});
test("only a fully closed interval blocks a path, never unknown, mixed or incomplete evidence", async () => {
  const { blockedEntrance } = await import("../web/src/mercedes.ts");
  const result = (states) => ({
    cycles: 0,
    truncated: false,
    steps: [{ link: 1, intervals: states.map((s, i) => [i, i, s]) }],
  });
  assert.equal(blockedEntrance(result(["closed"])), 1);
  for (const states of [
    [],
    ["unknown"],
    ["open", "closed"],
    ["conflict"],
    ["closed", "unknown"],
  ])
    assert.equal(blockedEntrance(result(states)), undefined);
  assert.equal(
    blockedEntrance({ ...result(["closed"]), truncated: true }),
    undefined,
  );
  assert.equal(
    blockedEntrance({ ...result(["closed"]), cycles: 1 }),
    undefined,
  );
});
