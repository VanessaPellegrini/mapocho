import test from "node:test";
import assert from "node:assert/strict";
import { graph, readView, permitted, activity } from "../web/src/model.ts";
test("only listed canal origins form candidate links", () => {
  const links = graph([
    { id: "c", parent: "mapocho" },
    { id: "orphan", parent: null },
  ]);
  assert.equal(links.find((e) => e.to === "c").state, "unknown");
  assert.equal(
    links.some((e) => e.to === "orphan"),
    false,
  );
});
test("a shared selection never mixes releases or sends a private query", () => {
  const view = readView("#release=old&reach=c&address=private", "r1");
  assert.equal(view.stale, true);
  assert.equal(view.reach, "mapocho");
  assert.equal(JSON.stringify(view).includes("private"), false);
});
test("the report must exist at the selected cutoff", () => {
  const r = {
    issued: "2026-12-10",
    url: "https://firmador.mop.gob.cl/Publico/ValidaDoc?n=xx",
  };
  assert.equal(permitted(r, "2026-12-09"), false);
  assert.equal(permitted(r, r.issued), true);
  assert.equal(permitted({ ...r, url: "javascript:void(0)" }, r.issued), false);
});
test("only effective records change hypothetical gate states", () => {
  assert.deepEqual(activity("unknown"), []);
  assert.deepEqual(activity("closure"), [
    [480, 600, true],
    [600, 720, false],
  ]);
});
test("a river observation never applies to a canal or earlier report date", async () => {
  const { measurement } = await import("../web/src/model.ts");
  assert.equal(measurement("mapocho", "2026-12-23")?.value, 0.95);
  assert.equal(measurement("mapocho", "2026-12-22"), undefined);
  assert.equal(measurement("c", "2026-12-23"), undefined);
});
test("measured fractions cannot be mixed or silently converted", async () => {
  const { difference } = await import("../web/src/model.ts");
  const first = measurementAt("2026-12-03"),
    last = measurementAt("2026-12-10");
  function measurementAt(date) {
    return observations.measurement("mapocho", date);
  }
  assert.ok(Math.abs(difference(last, first) + 18.95) < 1e-8);
  assert.equal(difference(last, measurementAt("2026-12-23")), null);
  assert.equal(difference(last, undefined), null);
});
import * as observations from "../web/src/model.ts";
test("hypothetical closures only remove the chosen intake path", () => {
  const list = [
    { id: "east", parent: "mapocho" },
    { id: "west", parent: "mapocho" },
    { id: "child", parent: "east" },
  ];
  const edits = observations.scenarioGraph(list, "east", "closed");
  assert.equal(edits.find((e) => e.to === "east").state, "closed");
  assert.equal(edits.find((e) => e.to === "west").state, "unknown");
  assert.equal(edits.find((e) => e.to === "child").state, "unknown");
  assert.equal(graph(list).find((e) => e.to === "east").state, "unknown");
});
test("tour preserves the direction and both endpoints", () => {
  const line = [
    [3, 4],
    [0, 4],
    [0, 0],
  ];
  assert.deepEqual(observations.follow(line, 0), [3, 4]);
  assert.deepEqual(observations.follow(line, 1), [0, 0]);
  assert.deepEqual(observations.follow(line, 3 / 7), [0, 4]);
});
test("tour cannot bridge disconnected geography", () => {
  const rivers = [
    {
      id: "sf",
      lines: [
        [
          [4, 0],
          [3, 1],
        ],
      ],
    },
    {
      id: "mapocho",
      lines: [
        [
          [3, 1],
          [2, 1],
        ],
      ],
    },
    {
      id: "bajo",
      lines: [
        [
          [2, 1],
          [0, 1],
        ],
      ],
    },
  ];
  assert.deepEqual(observations.route(rivers), [
    [4, 0],
    [3, 1],
    [2, 1],
    [0, 1],
  ]);
  rivers[1].lines = [];
  assert.deepEqual(observations.route(rivers), []);
});
test("context tiles are bounded and local search ignores accents", () => {
  const names = { "Avenida Libertador": [1, 3], "Simón Bolívar": [2, 2] };
  assert.deepEqual(observations.findStreets(names, "simon"), [
    ["Simón Bolívar", [2, 2]],
  ]);
  assert.deepEqual(observations.findStreets(names, "a"), []);
  assert.deepEqual(
    observations.visibleTiles(
      { size: 10, tiles: ["1-1", "100-100"] },
      [10, 10],
      15,
    ),
    ["1-1"],
  );
});
test("the document clock preserves earlier sample dates", () => {
  assert.deepEqual(observations.documentHistory("2026-12-17"), []);
  const docket = observations.documentHistory("2026-12-18");
  assert.equal(docket.length, 3);
  assert.equal(docket[0].date, "2026-11-23");
  assert.ok(docket.every((r) => r.author.includes("Pudahuel")));
  const later = observations.documentHistory("2026-12-23");
  assert.equal(later[3].author, "Gobierno de Chile");
  assert.equal(later[3].fraction, "sin especificar");
});
test("A flight cannot cross an inventory gap or move a sample onto a river", () => {
  const rivers = [
    {
      id: "dolores",
      lines: [
        [
          [1, 1],
          [2, 2],
        ],
      ],
    },
    {
      id: "sf",
      lines: [
        [
          [2, 2],
          [3, 3],
        ],
      ],
    },
    {
      id: "mapocho",
      lines: [
        [
          [3, 3],
          [4, 4],
        ],
      ],
    },
    {
      id: "bajo",
      lines: [
        [
          [4, 4],
          [0, 4],
        ],
      ],
    },
  ];
  const marker = [1, 1.2];
  assert.deepEqual(observations.route(rivers, marker)[0], [1, 1]);
  assert.deepEqual(marker, [1, 1.2]);
  assert.deepEqual(observations.route(rivers, [15, 15]), []);
  rivers[0].lines[0][1] = [2, 2.1];
  assert.deepEqual(observations.route(rivers, marker), []);
});
test("Field data stay tied to the inspection date and headwaters", () => {
  const data = { date: "2026-12-01", sites: [] };
  assert.equal(observations.fieldReport(data, "dolores", data.date), data);
  assert.equal(observations.fieldReport(data, "sf", "2026-12-02"), undefined);
  assert.equal(observations.fieldReport(data, "mapocho", data.date), undefined);
});
