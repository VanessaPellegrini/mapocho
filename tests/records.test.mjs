import test from "node:test";
import assert from "node:assert/strict";
import { caseFile, stopsNear } from "../web/src/incident.ts";

test("the Nov 25 record separates reported times from the approximate detection interval", () => {
  assert.equal(caseFile.discharge.start, "2026-11-25T03:40");
  assert.equal(caseFile.discharge.end, "2026-11-25T06:50");
  assert.deepEqual(caseFile.detection.hoursAfterStart, [8, 10]);
  assert.match(caseFile.detection.source.url, /1104458097#page=107$/);
  assert.deepEqual(caseFile.samples.rows, [
    { time: "06:00", dissolvedMn: 0.132, ph: null },
    { time: "10:00", dissolvedMn: 0.158, ph: null },
    { time: "14:00", dissolvedMn: 1.824, ph: 4.4 },
  ]);
  assert.match(caseFile.samples.source.url, /1104458097#page=92$/);
  assert.equal(caseFile.stops.length, 4);
  for (const stop of caseFile.stops)
    assert.match(stop.source.url, /1104458097#page=91$/);
});

test("filtering uses inclusive minutes from the discharge, preserving simultaneous stops", () => {
  assert.deepEqual(stopsNear(0), []);
  assert.deepEqual(stopsNear(646), []);
  assert.deepEqual(
    stopsNear(657).map((s) => s.name),
    ["San Enrique", "Lo Gallo"],
  );
  assert.deepEqual(
    stopsNear(668).map((s) => s.name),
    ["Lo Gallo"],
  );
  assert.deepEqual(
    stopsNear(704).map((s) => s.name),
    ["Vitacura", "El Bollo"],
  );
  assert.deepEqual(stopsNear(715), []);
});
