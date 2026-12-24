import { test } from "node:test";
import assert from "node:assert/strict";
import {
  inventory,
  selection,
  evidence,
  byDocument,
  display,
} from "../web/src/monitoring.ts";

const record = {
  issued: "2026-12-22",
  date: "2026-12-21",
  stations: { BC7: { canal: "root" }, MAL: { canal: null } },
  cessation: { issued: "2026-12-21", date: "2026-12-19", canal: "root" },
};
const items = [
  { id: "root", parent: "mapocho" },
  { id: "a", parent: "root" },
  { id: "b", parent: "a" },
  { id: "loop", parent: "loop" },
  { id: "MAL", parent: null },
];
test("A reported cessation is dated separately from the action and the samples", () => {
  assert.deepEqual(byDocument(record, "2026-12-19"), {
    cessation: false,
    samples: false,
  });
  assert.deepEqual(byDocument(record, "2026-12-21"), {
    cessation: true,
    samples: false,
  });
  assert.deepEqual(byDocument(record, "2026-12-22"), {
    cessation: true,
    samples: true,
  });
  assert.equal(
    evidence(record, items, "root", "2026-12-20").cessation,
    undefined,
  );
  assert.equal(evidence(record, items, "root", "2026-12-21").code, "BC7");
  assert.equal(evidence(record, items, "root", "2026-12-22").code, undefined);
});
test("An upstream press report never carries observed concentrations into a branch", () => {
  const result = evidence(record, items, "b", "2026-12-21");
  assert.deepEqual(result.cessation, record.cessation);
  assert.equal(result.code, undefined);
  for (const id of ["MAL", "loop", "mapocho", "lost"]) {
    assert.deepEqual(evidence(record, items, id, "2026-12-21"), {
      cessation: undefined,
      code: undefined,
    });
  }
});
test("Retain the reported precision and censoring", () => {
  assert.equal(display("<0.00004"), "<0,00004");
  assert.equal(display("3.190"), "3,190");
});

test("The public coverage inventory distinguishes observation days from issue dates and excludes geometry", () => {
  const day = inventory(record, items, record.date);
  assert.equal(day.length, items.length);
  assert.equal(day[0].station, "BC7");
  assert.equal(day[0].documentInCutoff, false);
  assert.equal(day[1].station, null);
  assert.equal(day[1].reportedStopAt, "root");
  assert.equal(day[4].reportedStopAt, null);
  assert.equal(day[4].operation, "unknown");
  assert.equal(inventory(record, items, record.issued)[0].station, null);
  assert.equal(
    "lines" in
      inventory(record, [{ ...items[0], lines: [[[]]] }], record.date)[0],
    false,
  );
});
test("A selected canal exports source, units and observations only for its station", () => {
  const data = selection(record, items, "root", record.date);
  assert.equal(data.station.canal, "root");
  assert.equal(data.code, "BC7");
  assert.equal(selection(record, items, "b", record.date).station, undefined);
  assert.equal(
    selection(record, items, "root", "2026-12-22").station,
    undefined,
  );
});
