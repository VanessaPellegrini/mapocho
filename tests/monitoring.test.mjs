import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sampled,
  inventory,
  selection,
  evidence,
  byDocument,
  display,
} from "../web/src/monitoring.ts";

const record = {
  source: "original",
  issued: "2026-12-22",
  date: "2026-12-21",
  followups: [],
  stations: {
    BC7: { canal: "root", samples: [{}] },
    MAL: { canal: null, samples: [{}] },
  },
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
  assert.equal(data.source, "original");
  assert.equal(selection(record, items, "b", record.date).station, undefined);
  assert.equal(
    selection(record, items, "root", "2026-12-22").station,
    undefined,
  );
});

test("Daily coverage and export exclude dry visits and keep later evidence at the station", () => {
  const day = {
    date: "2026-12-23",
    issued: "2026-12-23",
    published: "2026-12-24",
    stations: {
      BC7: { canal: "root", samples: [{ values: { Mn: "0.564" } }] },
      EBA: { canal: "a", samples: [], dry: { time: "05:43" } },
      MAL: { canal: null, samples: [{}] },
    },
  };
  const series = { ...record, followups: [day] };
  assert.deepEqual([...sampled(series, day.date)], ["root"]);
  assert.equal(sampled(series, day.published).size, 0);
  assert.equal(
    selection(series, items, "root", day.date).station,
    day.stations.BC7,
  );
  assert.equal(selection(series, items, "a", day.date).station, undefined);
  assert.equal(inventory(series, items, day.date)[0].documentInCutoff, true);
  assert.equal(inventory(series, items, day.date)[1].operation, "unknown");
  assert.equal(selection(series, items, "b", day.date).code, undefined);
});

test("Document cutoff follows the query date even while inspecting a different sample day", () => {
  const day = { ...record, date: "2026-12-22", issued: "2026-12-23" };
  const series = { ...record, followups: [day] };
  assert.equal(
    inventory(series, items, day.date, "2026-12-21")[0].documentInCutoff,
    false,
  );
  assert.equal(
    inventory(series, items, day.date, "2026-12-25")[0].documentInCutoff,
    true,
  );
  assert.equal(
    inventory(series, items, day.date, "2026-12-20")[0].reportedStopAt,
    null,
  );
  assert.equal(display(undefined), "Sin dato");
});

test("The latest survey through the cutoff is selected without inventing a new sample", async () => {
  const { closestSurvey } = await import("../web/src/monitoring.ts");
  const series = {
    ...record,
    followups: [{ date: "2026-12-22" }, { date: "2026-12-23" }],
  };
  assert.equal(closestSurvey(series, "2026-12-22").date, "2026-12-22");
  assert.equal(closestSurvey(series, "2026-12-25").date, "2026-12-23");
});
