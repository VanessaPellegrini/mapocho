import type { Monitoring, Survey } from "./monitoring";
export type Point = [number, number];
export interface Reach {
  id: string;
  name: string;
  lines: Point[][];
  parent?: string | null;
  source?: string;
  origin?: string;
  supply?: string;
  gapMeters?: number;
}
export interface Report {
  number: string;
  issued: string;
  url: string;
}
export type Inspection = {
  date: string;
  source: string;
  document: string;
  sites: {
    id: string;
    name: string;
    point: Point;
    east: number;
    north: number;
    ph: number | null;
  }[];
};
export interface Basin {
  monitoring: Monitoring;
  inspection: Inspection;
  width: number;
  height: number;
  west: number;
  north: number;
  step: number;
  release: string;
  generated: string;
  canals: (Reach & { supply: string; source: string; parent: string })[];
  unresolved: Reach[];
  rivers: Reach[];
  reports: Report[];
  context?: ContextIndex;
}
export type State = "open" | "closed" | "unknown";
type Edge = { from: string; to: string; state: State };
export type Trace = Record<string, State>;
export type Scenario = "unknown" | "closure" | "open";
export function graph(canals: Pick<Reach, "id" | "parent">[]): Edge[] {
  const origin: Edge[] = [
    { from: "dolores", to: "sf", state: "open" },
    { from: "sf-upper", to: "sf", state: "open" },
    { from: "sf", to: "mapocho", state: "open" },
    { from: "molina", to: "mapocho", state: "open" },
    { from: "mapocho", to: "bajo", state: "open" },
    { from: "maipo", to: "bajo", state: "open" },
  ];
  for (const c of canals)
    if (c.parent) origin.push({ from: c.parent, to: c.id, state: "unknown" });
  return origin;
}
export function permitted(r: Pick<Report, "issued" | "url">, date: string) {
  return r.issued <= date && r.url.startsWith("https://firmador.mop.gob.cl/");
}
export function activity(condition: Scenario) {
  if (condition === "closure")
    return [
      [480, 600, true],
      [600, 720, false],
    ];
  if (condition === "open") return [[480, 720, true]];
  return [];
}
export function readView(hash: string, release: string) {
  const p = new URLSearchParams(hash.slice(1));
  const stale = p.has("release") && p.get("release") !== release;
  return { stale, reach: stale ? "mapocho" : p.get("reach") || "mapocho" };
}
export function bounds(list: Reach[]) {
  const xy = list.flatMap((r) => r.lines.flat());
  const x = xy.map((p) => p[0]),
    y = xy.map((p) => p[1]);
  const left = Math.min(...x),
    top = Math.min(...y);
  const width = Math.max(...x) - left,
    height = Math.max(...y) - top;
  return { x: left + width / 2, y: top + height / 2, width, height };
}
export const normalize = (text: string) =>
  text
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const record =
  "https://snifa.sma.gob.cl/General/Descargar/2061200101740#page=4";
const report =
  "https://www.gob.cl/noticias/actualizacion-los-bronces-autoridades-impulsan-acciones-legales/";
const series = [
  {
    date: "2026-11-23",
    value: 0.114,
    time: "Hora sin precisar",
    url: record,
    fraction: "disuelto",
  },
  {
    date: "2026-12-03",
    value: 20.1,
    time: "18:00",
    url: record,
    fraction: "disuelto",
  },
  {
    date: "2026-12-10",
    value: 1.15,
    time: "13:00",
    url: record,
    fraction: "disuelto",
  },
  {
    date: "2026-12-23",
    value: 0.95,
    time: "07:00",
    url: report,
    fraction: "sin especificar",
  },
];
export const readings = series.map((row) => ({
  ...row,
  issued: row.url === record ? "2026-12-18" : "2026-12-23",
  author:
    row.url === record ? "Municipalidad de Pudahuel" : "Gobierno de Chile",
  method: null,
  parameter: "Manganeso",
  site: "Bocatoma San Enrique",
  unit: "mg/L",
}));
export function documentHistory(date: string) {
  return readings.filter((row) => row.issued <= date);
}
export function measurement(id: string, date: string) {
  if (id === "mapocho") return readings.find((m) => m.date === date);
}
type Reading = (typeof readings)[number];
export function difference(a?: Reading, b?: Reading) {
  if (!a || !b || a.fraction === "sin especificar") return null;
  const key = (m: Reading) =>
    [m.parameter, m.fraction, m.unit, m.site].join("/");
  return key(a) === key(b) ? a.value - b.value : null;
}
export function scenarioGraph(
  canals: Pick<Reach, "id" | "parent">[],
  id: string,
  state: State,
): Edge[] {
  return graph(canals).map((edge) =>
    edge.to === id ? { ...edge, state } : edge,
  );
}
export function follow(line: Point[], progress: number): Point {
  const lengths = line.map(([x, y], i) =>
    i ? Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) : 0,
  );
  let remaining = lengths.reduce((a, b) => a + b, 0) * progress;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    if (remaining <= lengths[i] && lengths[i] > 0) {
      const f = remaining / lengths[i];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    remaining -= lengths[i];
  }
  return line[line.length - 1];
}
function directed(rivers: Reach[]) {
  const edges = new Map<string, Point[]>();
  for (const r of rivers)
    for (const line of r.lines)
      for (let i = 1; i < line.length; i++) {
        const from = line[i - 1].join();
        const next = edges.get(from) ?? [];
        next.push(line[i]);
        edges.set(from, next);
      }
  return edges;
}
function departure(rivers: Reach[], reference?: Point) {
  if (!reference)
    return rivers
      .find((r) => r.id === "sf")
      ?.lines.flat()
      .reduce((a, b) => (a[1] < b[1] ? a : b));
  const distance = ([x, y]: Point) =>
    Math.hypot(x - reference[0], y - reference[1]);
  const site = rivers
    .find((r) => r.id === "dolores")
    ?.lines.flat()
    .reduce((a, b) => (distance(a) < distance(b) ? a : b));
  // Camera anchor only. No sample coordinate becomes a hydraulic edge.
  if (site && distance(site) < 1) return site;
}
export function route(rivers: Reach[], reference?: Point) {
  const named = rivers.filter((r) =>
    ["sf", "mapocho", "bajo", "dolores"].includes(r.id),
  );
  const edges = directed(named);
  const start = departure(named, reference);
  if (!start) return [];
  const end = named
    .find((r) => r.id === "bajo")!
    .lines.flat()
    .reduce((a, b) => (a[0] < b[0] ? a : b));
  const prev = new Map<string, Point>(),
    queue = [start];
  for (const p of queue) {
    for (const next of edges.get(p.join()) ?? []) {
      if (!prev.has(next.join())) {
        prev.set(next.join(), p);
        queue.push(next);
      }
    }
  }
  return reconstruct(start, end, prev);
}
function reconstruct(start: Point, end: Point, prev: Map<string, Point>) {
  const points = [end];
  let p = end;
  while (p.join() !== start.join()) {
    const q = prev.get(p.join());
    if (!q) return [];
    points.push(q);
    p = q;
  }
  return points.reverse();
}
export type Streets = Record<string, Point>;
export type ContextIndex = {
  size: number;
  tiles: string[];
  release: string;
  streets: Streets;
};
export function findStreets(streets: Streets, search: string) {
  const query = normalize(search.trim());
  if (query.length < 3) return [];
  return Object.entries(streets)
    .filter(([name]) => normalize(name).includes(query))
    .slice(0, 15);
}
export function visibleTiles(
  index: Pick<ContextIndex, "size" | "tiles">,
  center: Point,
  radius: number,
) {
  const distance = (tile: string) => {
    const [x, y] = tile.split("-").map(Number);
    return Math.hypot(
      (x + 0.5) * index.size - center[0],
      (y + 0.5) * index.size - center[1],
    );
  };
  return index.tiles
    .filter((tile) => distance(tile) < radius + index.size)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, 25);
}

export function pathQuery(
  canals: Reach[],
  release: string,
  start: string,
  upstream: boolean,
) {
  const links = graph(canals).map(({ from, to, state }) => ({
    from,
    to,
    control: state === "unknown" ? to : null,
  }));
  return {
    kind: "paths",
    start,
    upstream,
    release,
    revision: "structural-v1",
    links,
  };
}
export function fieldReport(data: Inspection, id: string, date: string) {
  if (data.date === date && ["dolores", "sf"].includes(id)) return data;
}

export function routingPlan(basin: Basin, start: string, trace: Trace) {
  const network = graph(basin.canals);
  const inside = (id: string) =>
    trace[id] === "open" || trace[id] === "unknown";
  const internal = network.filter((e) => inside(e.from) && inside(e.to));
  const inflows = network
    .filter((e) => inside(e.to) && e.to !== start && !inside(e.from))
    .map(({ from, to }) => ({ from, to }));
  const reaches = [...basin.rivers, ...basin.canals]
    .filter((r) => inside(r.id))
    .map(({ id, name }) => ({ id, name }));
  return {
    format: "mapocho-routing-v1",
    release: basin.release,
    start,
    inflows,
    reaches,
    query: {
      kind: "routing",
      solver: "mix-delay-v1",
      seconds: null,
      steps: null,
      sources: [start, ...inflows.map((e) => e.to)].map((node) => ({
        node,
        m3_s: null,
        kg_s: null,
        pulse: null,
      })),
      links: internal.map(({ from, to }) => ({
        from,
        to,
        lag: null,
        allocation: null,
        closed: null,
      })),
    },
  };
}
export type RoutingPlan = ReturnType<typeof routingPlan>;
function objectFields(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw Error("Expected object");
  return Object.fromEntries(Object.entries(value));
}
function checkRows(
  rows: unknown,
  expected: Record<string, unknown>[],
  keys: string[],
) {
  if (!Array.isArray(rows) || rows.length !== expected.length)
    throw Error("Incomplete worksheet");
  for (const [i, expectedRow] of expected.entries()) {
    const row = objectFields(rows[i]);
    if (keys.some((k) => row[k] !== expectedRow[k]))
      throw Error("Changed network");
  }
}
export function planQuery(value: unknown, plan: RoutingPlan) {
  const file = objectFields(value);
  if (
    (["format", "release", "start"] as const).some((k) => file[k] !== plan[k])
  )
    throw Error("Wrong context");
  const scenario = objectFields(file.query);
  if (scenario.kind !== "routing" || scenario.solver !== plan.query.solver)
    throw Error("Wrong model");
  checkRows(file.inflows, plan.inflows, ["from", "to"]);
  checkRows(file.reaches, plan.reaches, ["id", "name"]);
  checkRows(scenario.links, plan.query.links, ["from", "to"]);
  checkRows(scenario.sources, plan.query.sources, ["node"]);
  return scenario;
}

export type SampleMode = "cumulative" | "daily" | "hidden";
export function sampleMode(value: string | null): SampleMode {
  return value === "daily" || value === "hidden" ? value : "cumulative";
}

export function ageInDays(sample: string, date: string) {
  return (Date.parse(date) - Date.parse(sample)) / 86400000;
}

export type SampleEntry = { id: string; date: string } & (
  | { kind: "river"; reading: Reading }
  | { kind: "field"; site: Inspection["sites"][number] }
  | {
      kind: "canal";
      station: Survey["stations"][string];
      issued: string;
      published?: string;
    }
);

function canalHistory(monitoring: Monitoring): SampleEntry[] {
  const rows: SampleEntry[] = [];
  for (const day of [monitoring, ...monitoring.followups]) {
    for (const [code, station] of Object.entries(day.stations)) {
      if (!station.samples.length) continue;
      const { date, issued, published } = day;
      rows.push({
        kind: "canal",
        id: code + "-" + date,
        date,
        issued,
        published,
        station,
      });
    }
  }
  return rows;
}

export function sampleHistory(
  { inspection, monitoring }: Pick<Basin, "inspection" | "monitoring">,
  date: string,
  mode: SampleMode,
): SampleEntry[] {
  if (mode === "hidden") return [];
  const rows: SampleEntry[] = readings.map((reading) => ({
    kind: "river",
    id: reading.date,
    date: reading.date,
    reading,
  }));
  for (const site of inspection.sites) {
    if (site.ph !== null)
      rows.push({ kind: "field", id: site.id, date: inspection.date, site });
  }
  rows.push(...canalHistory(monitoring));
  return rows
    .filter((r) => (mode === "daily" ? r.date === date : r.date <= date))
    .sort((a, b) => b.date.localeCompare(a.date));
}
