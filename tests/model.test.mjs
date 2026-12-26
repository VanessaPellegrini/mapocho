import test from "node:test";
import assert from "node:assert/strict";
import {
  sampleMode,
  sampleHistory,
  ageInDays,
  routingPlan,
  planQuery,
  graph,
  readView,
  permitted,
  activity,
} from "../web/src/model.ts";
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
test("A worksheet keeps inflows at the edge of a downstream trace without assigning rates or withdrawals", () => {
  const basin = {
    release: "v",
    rivers: [],
    canals: [
      { id: "east", parent: "mapocho", name: "East" },
      { id: "west", parent: "mapocho", name: "West" },
    ],
  };
  const trace = {
    sf: "open",
    mapocho: "open",
    bajo: "open",
    east: "unknown",
    west: "unknown",
  };
  const plan = routingPlan(basin, "sf", trace);
  assert.deepEqual(
    plan.query.sources.map((s) => s.node),
    ["sf", "mapocho", "bajo"],
  );
  assert.deepEqual(
    plan.inflows.map((s) => s.from),
    ["molina", "maipo"],
  );
  assert.equal(plan.query.links.length, 4);
  assert.ok(
    plan.query.links.every(
      (l) => l.closed === null && l.lag === null && l.allocation === null,
    ),
  );
  assert.ok(
    plan.query.sources.every(
      (s) => s.kg_s === null && s.m3_s === null && s.pulse === null,
    ),
  );
  assert.equal(
    routingPlan(basin, "west", { west: "open" }).query.links.length,
    0,
  );
});
test("A completed worksheet must match the selected network, starting reach, boundaries and links", () => {
  const basin = { release: "v", rivers: [], canals: [] };
  const plan = routingPlan(basin, "mapocho", { mapocho: "open", bajo: "open" });
  const filled = structuredClone(plan);
  filled.query.seconds = 60;
  filled.query.links[0].lag = 1;
  assert.equal(planQuery(filled, plan).seconds, 60);
  for (const change of [
    { release: "other" },
    { start: "another" },
    { format: "other" },
    { query: null },
    { query: { ...filled.query, kind: "trace" } },
    { query: { ...filled.query, links: [] } },
    { query: { ...filled.query, sources: [] } },
  ]) {
    assert.throws(() => planQuery({ ...filled, ...change }, plan));
  }
  filled.query.links[0].to = "molina";
  assert.throws(() => planQuery(filled, plan));
});

const sampleBasin = {
  inspection: {
    date: "2026-12-01",
    sites: [
      { id: "N", ph: null },
      { id: "P1", ph: 6.5 },
    ],
  },
  monitoring: {
    date: "2026-12-21",
    followups: [],
    stations: {
      BC7: { canal: "root", samples: [{}] },
      MAL: { canal: null, samples: [{}] },
    },
  },
};
test("Cumulative playback keeps original dates, including unmapped samples, and rewinds by collection day", () => {
  assert.equal(sampleMode(null), "cumulative");
  assert.equal(sampleMode("other"), "cumulative");
  const history = sampleHistory(sampleBasin, "2026-12-22", "cumulative");
  assert.deepEqual(
    history.map((r) => r.id),
    [
      "BC7-2026-12-21",
      "MAL-2026-12-21",
      "2026-12-10",
      "2026-12-03",
      "P1",
      "2026-11-23",
    ],
  );
  assert.equal(history[1].station.canal, null);
  assert.equal(ageInDays(history.at(-1).date, "2026-12-22"), 29);
  assert.equal(ageInDays("2026-12-01", "2026-12-01"), 0);
  assert.deepEqual(
    sampleHistory(sampleBasin, "2026-11-30", "cumulative").map((r) => r.id),
    ["2026-11-23"],
  );
});
test("Daily and hidden overlays never carry earlier or future samples", () => {
  assert.equal(sampleMode("daily"), "daily");
  assert.equal(sampleMode("hidden"), "hidden");
  assert.deepEqual(sampleHistory(sampleBasin, "2026-12-22", "daily"), []);
  assert.deepEqual(sampleHistory(sampleBasin, "2026-12-21", "hidden"), []);
  assert.deepEqual(
    sampleHistory(sampleBasin, "2026-12-01", "daily").map((r) => r.id),
    ["P1"],
  );
});

test("Canal history retains each dated visit with water, never a dry visit or an undated report", () => {
  const day = {
    date: "2026-12-23",
    stations: {
      BC7: { canal: "root", samples: [{}] },
      EBA: { canal: "a", samples: [], dry: { time: "05:43" } },
    },
  };
  const basin = {
    ...sampleBasin,
    monitoring: { ...sampleBasin.monitoring, followups: [day] },
  };
  const entries = sampleHistory(basin, "2026-12-25", "cumulative");
  assert.deepEqual(
    entries.filter((e) => e.kind === "canal").map((e) => e.date),
    ["2026-12-23", "2026-12-21", "2026-12-21"],
  );
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  assert.deepEqual(sampleHistory(basin, "2026-12-24", "daily"), []);
  assert.equal(observations.measurement("mapocho", "2026-12-24"), undefined);
});
