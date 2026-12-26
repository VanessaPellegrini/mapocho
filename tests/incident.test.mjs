import { test } from "node:test";
import assert from "node:assert/strict";
import {
  episodes,
  operations,
  elapsed,
  clock,
  profile,
  registration,
  firstDayClosure,
  comparison,
  position,
} from "../web/src/incident.ts";

test("Santiago time crosses midnight without rounding a closure to its day", () => {
  const first = episodes[0];
  assert.equal(firstDayClosure("14:47"), 667);
  assert.equal(elapsed(first), 190);
  assert.equal(clock(first, 1220), "26 nov · 00:00");
  assert.deepEqual(
    operations.map((o) => o.time),
    ["14:37", "14:47", "15:24", "15:24", null],
  );
  assert.equal(registration(operations[0], first, 656), "Posterior");
  assert.equal(registration(operations[0], first, 657), "Cese registrado");
  const last = episodes.at(-1);
  assert.equal(elapsed(last), 2856);
  assert.equal(registration(operations.at(-1), last, 120), "Hora desconocida");
  assert.equal(registration(operations.at(-1), last, 1424), "Hora desconocida");
  assert.equal(registration(operations.at(-1), last, 1425), "Cese informado");
  assert.equal(registration(operations.at(-1), last, 1440), "Cese informado");
  assert.equal(registration(operations.at(-1), first, 120), "Posterior");
});
test("The incident log retains uncertain cutoffs and never converts a general order into individual closures", () => {
  assert.equal(episodes.length, 6);
  assert.match(episodes.at(-1).note, /SMA/);
  assert.ok(
    episodes.every(
      (e) =>
        elapsed(e) > 0 && e.sources.every((s) => s.url.startsWith("https://")),
    ),
  );
  assert.deepEqual(
    operations.filter((o) => o.intake).map((o) => o.intake),
    [255, 191],
  );
});
test("Broken geometry is unavailable, and the cursor follows the bends of the course", () => {
  assert.equal(profile([], 200), null);
  const course = [
    [10, 2],
    [10, 3],
  ];
  assert.deepEqual(position(course, [0, 200], 0), course[0]);
  assert.deepEqual(position(course, [0, 200], 201), course[1]);
  assert.equal(
    profile(
      [
        [0, 0],
        [0, 5],
        [3, 5],
      ],
      200,
    ),
    null,
  );
  assert.deepEqual(
    position(
      [
        [0, 0],
        [0, 5],
        [3, 5],
      ],
      [0, 1000, 1600],
      1200,
    ),
    [1, 5],
  );
});

test("Closure times include both passage boundaries and respect an unknown hour", () => {
  const e = episodes[0];
  const gate = operations[3];
  assert.equal(
    comparison(operations[4], episodes.at(-1), [1424, 1500]),
    "El día del cese coincide. Falta la hora.",
  );
  assert.equal(
    comparison(gate, e, [704, 800]),
    "Cese dentro de la ventana simulada",
  );
  assert.equal(
    comparison(gate, e, [500, 704]),
    "Cese dentro de la ventana simulada",
  );
  assert.equal(comparison(gate, e, [705, 900]), "Cese anterior a la ventana");
  assert.equal(comparison(gate, e, [100, 703]), "Cese posterior a la ventana");
  assert.equal(
    comparison(operations[4], episodes.at(-1), [1425, 1500]),
    "Cese anterior a la ventana",
  );
});

test("Residual flows stay documented outside the bounded replay", () => {
  const last = episodes.at(-1);
  assert.equal(last.end, "2026-12-20T23:51");
  assert.match(last.note, /23 dic/);
  assert.match(last.note, /25 dic/);
  assert.equal(
    last.sources.filter((s) => s.url.startsWith("https://www.gob.cl/")).length,
    2,
  );
});

test("Official bulletins only appear at their reporting cutoff", async () => {
  const { bulletins } = await import("../web/src/incident.ts");
  assert.deepEqual(bulletins("2026-12-23"), []);
  assert.deepEqual(
    bulletins("2026-12-24").map((row) => row.issued),
    ["2026-12-24"],
  );
  assert.deepEqual(
    bulletins("2026-12-25").map((row) => row.issued),
    ["2026-12-25", "2026-12-24"],
  );
  assert.match(bulletins("2026-12-24")[0].summary, /0,83 mg\/L/);
});
