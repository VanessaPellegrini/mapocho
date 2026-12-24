import test from "node:test";
import assert from "node:assert/strict";
import { visibility } from "../web/src/fog.ts";

test("all terrain edges disappear into fog without changing the interior", () => {
  const width = 1024,
    height = 714;
  for (const [x, y] of [
    [0, 300],
    [1023, 300],
    [160, 0],
    [160, 713],
    [0, 0],
  ]) {
    assert.equal(visibility(x, y, width, height), 0);
  }
  assert.equal(visibility(500, 386, width, height), 1);
  assert.equal(visibility(100, 100, width, height), 1);
});

test("fog is gradual, irregular and anchored to the same ground coordinates", () => {
  const row = () =>
    Array.from({ length: 320 }, (_, x) => visibility(x + 100, 32, 1024, 714));
  const values = row();
  assert.deepEqual(row(), values);
  assert.ok(values.every((v) => v >= 0 && v <= 1));
  assert.ok(Math.max(...values) - Math.min(...values) > 0.3);
  assert.ok(values.some((v) => v > 0.25 && v < 0.75));
});
