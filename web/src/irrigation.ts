import type { Basin, Point, Trace } from "./model";

export type Area = {
  id: number;
  province: string;
  hectares: number;
  parts: Point[][][];
};
export type Intake = { id: number; name: string; point: Point };
export type Work = {
  code: string;
  layer: 0 | 1;
  canal: string;
  name: string;
  kind: string;
  point: Point;
  psad56: Point;
  geometry: Point;
  disagreement: number;
  offset: number;
  flags: ("name" | "distance")[];
};
export type Feature = Area | Intake | Work;
export interface Inventory {
  source: string;
  year: number;
  version: string;
  network: string;
  worksSource: string;
  works: Work[];
  zones: Area[];
  intakes: Intake[];
}
type Kind = "connection" | "delivered" | "withheld";
type RecordRow = {
  area: number;
  canal: string;
  kind: Kind;
  from: string;
  until: string;
  source: string;
};
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function date(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const time = Date.parse(value);
  return (
    Number.isFinite(time) && new Date(time).toISOString().startsWith(value)
  );
}
function source(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}
function kind(value: unknown): value is Kind {
  return (
    value === "connection" || value === "delivered" || value === "withheld"
  );
}
function row(value: unknown): RecordRow {
  if (!object(value) || Object.keys(value).length !== 6)
    throw Error("Invalid fields");
  const { area, canal } = value;
  if (typeof area !== "number" || typeof canal !== "string")
    throw Error("Invalid identifiers");
  return { area, canal, ...details(value) };
}
function details(value: Record<string, unknown>) {
  if (!date(value.from) || !date(value.until) || value.from > value.until)
    throw Error("Invalid dates");
  if (!source(value.source)) throw Error("Invalid URL");
  return {
    from: value.from,
    until: value.until,
    source: value.source,
    kind: readKind(value.kind),
  };
}
function readKind(value: unknown) {
  if (!kind(value)) throw Error("Unknown record type");
  return value;
}
function active(link: RecordRow, day: string) {
  return link.from <= day && link.until >= day;
}
function checkDelivery(record: RecordRow, links: RecordRow[]) {
  if (record.kind === "connection") return;
  if (record.from !== record.until) throw Error("Expected one delivery day");
  if (
    !links.some(
      (link) =>
        link.area === record.area &&
        link.canal === record.canal &&
        active(link, record.from),
    )
  )
    throw Error("Missing connection");
}
export function readRecords(
  input: unknown,
  inventory: Inventory,
  basin: Basin,
) {
  if (
    !object(input) ||
    input.version !== inventory.version ||
    input.release !== basin.release
  )
    throw Error("Wrong release");
  if (!Array.isArray(input.records)) throw Error("Missing records");
  const rows: RecordRow[] = input.records.map(row);
  const areas = new Set(inventory.zones.map((z) => z.id));
  const canals = new Set(basin.canals.map((c) => c.id));
  const links = rows.filter((r) => r.kind === "connection");
  rows.forEach((r) => {
    if (!areas.has(r.area) || !canals.has(r.canal))
      throw Error("Unknown area or canal");
    checkDelivery(r, links);
  });
  return rows;
}
function status(
  records: RecordRow[],
): "delivered" | "withheld" | "conflict" | "unknown" {
  const answers = new Set(records.map((r) => r.kind));
  answers.delete("connection");
  if (answers.size > 1) return "conflict";
  return answers.has("delivered")
    ? "delivered"
    : answers.has("withheld")
      ? "withheld"
      : "unknown";
}
export function supply(rows: RecordRow[], area: number, day: string) {
  const matching = rows.filter((r) => r.area === area && active(r, day));
  const ids = new Set(matching.map((r) => r.canal));
  return Array.from(ids, (canal) => {
    const records = matching.filter((r) => r.canal === canal);
    return { canal, records, status: status(records) };
  });
}

export function compatible(
  inventory: Inventory,
  release: string,
  requested: string | null,
) {
  return (
    inventory.network === release &&
    Array.isArray(inventory.works) &&
    (requested === null || requested === inventory.version)
  );
}
function includesCanal(trace: Trace, canal: string) {
  return trace[canal] === "open" || trace[canal] === "unknown";
}
export function branchAreas(records: RecordRow[], trace: Trace, date: string) {
  const groups = new Map<number, RecordRow[]>();
  for (const row of records) {
    if (!active(row, date) || !includesCanal(trace, row.canal)) continue;
    const group = groups.get(row.area) ?? [];
    group.push(row);
    groups.set(row.area, group);
  }
  return new Map(
    Array.from(groups, ([id, rows]) => [id, supply(rows, id, date)]),
  );
}
export function branchInventory(
  inventory: Inventory | undefined,
  records: RecordRow[],
  trace: Trace,
  date: string,
) {
  const works =
    inventory?.works.filter((w) => includesCanal(trace, w.canal)) ?? [];
  return {
    sites: works.filter((w) => !w.flags.length),
    review: works.filter((w) => w.flags.length),
    areas: branchAreas(records, trace, date),
    trace,
  };
}

export function summarize(
  branch: ReturnType<typeof branchInventory>,
  canals: Basin["canals"],
) {
  const works = [...branch.sites, ...branch.review];
  const areas = new Map<string, number>();
  for (const routes of branch.areas.values()) {
    for (const route of routes)
      areas.set(route.canal, (areas.get(route.canal) ?? 0) + 1);
  }
  const channels = canals
    .filter((c) => includesCanal(branch.trace, c.id))
    .map(({ id, name }) => {
      const rows = works.filter((w) => w.canal === id);
      return {
        id,
        name,
        works: rows.length,
        gates: rows.filter((w) => w.kind === "Compuerta").length,
        pending: rows.filter((w) => w.flags.length).length,
        areas: areas.get(id) ?? 0,
      };
    });
  return {
    channels,
    total: works.length,
    gates: channels.reduce((sum, c) => sum + c.gates, 0),
  };
}

export type Delivery = ReturnType<typeof supply>[number] & { area: number };
export function canalDeliveries(areas: ReturnType<typeof branchAreas>) {
  const byCanal = new Map<string, Delivery[]>();
  for (const [area, routes] of areas) {
    for (const route of routes) {
      const rows = byCanal.get(route.canal) ?? [];
      rows.push({ area, ...route });
      byCanal.set(route.canal, rows);
    }
  }
  return byCanal;
}

export function highlightedAreas(
  areas: ReturnType<typeof branchAreas>,
  canals: Pick<Basin["canals"][number], "id">[],
) {
  const ids = new Set(canals.map((c) => c.id));
  const selected = new Set<number>();
  for (const [area, routes] of areas) {
    if (routes.some((r) => ids.has(r.canal))) selected.add(area);
  }
  return selected;
}
