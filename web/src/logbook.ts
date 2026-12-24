import type { pathQuery, Trace } from "./model";
import type { Report, Step } from "./Paths";
type Route = ReturnType<typeof pathQuery>;
type Link = Route["links"][number];

function link(route: Route, from: string, to: string) {
  const matching = route.links.filter((e) => e.from === from && e.to === to);
  if (matching.length !== 1) throw Error("Ambiguous link");
  return matching[0];
}
export function template(route: Route, path: string[], date: string) {
  const { release, start, upstream } = route;
  const edges = path.slice(1).map((to, i) => ({
    ...link(route, path[i], to),
    travel: null,
    source: "",
    records: [],
  }));
  return { release, start, upstream, date, revision: "", window: null, edges };
}
type Template = ReturnType<typeof template>;
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Expected an object");
  return Object.fromEntries(Object.entries(value));
}
function label(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    new TextEncoder().encode(value).length > 256
  )
    throw Error("Missing or long identifier");
  return value.trim();
}
function minute(value: unknown, max: number) {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > max
  )
    throw Error("Invalid minute");
  return value;
}
function interval(value: unknown, max: number) {
  if (!Array.isArray(value) || value.length !== 2)
    throw Error("Expected a pair");
  const low = minute(value[0], max),
    high = minute(value[1], max);
  if (low > high) throw Error("Reversed interval");
  return [low, high];
}
function record(value: unknown) {
  const row = object(value);
  const { action } = row;
  if (action !== "open" && action !== "closed" && action !== "order")
    throw Error("Unknown action");
  const start = minute(row.start, 1439),
    end = minute(row.end, 1440);
  if (start >= end) throw Error("Empty observation");
  return { start, end, action, source: label(row.source) };
}
function edge(input: unknown, expected: Link) {
  const row = object(input);
  if (
    row.from !== expected.from ||
    row.to !== expected.to ||
    row.control !== expected.control
  )
    throw Error("Wrong control");
  return {
    ...expected,
    ...transit(row),
    records: observations(row.records, expected.control),
  };
}
function observations(rows: unknown, control: string | null) {
  if (!Array.isArray(rows) || rows.length > 64)
    throw Error("Invalid event list");
  if (!control && rows.length) throw Error("No gate");
  return rows.map(record);
}
function transit(row: Record<string, unknown>) {
  if (row.travel === null) return { travel: null };
  return { travel: interval(row.travel, 1440), source: label(row.source) };
}
export function timed(input: unknown, expected: Template, route: Route) {
  const row = object(input);
  for (const key of ["release", "date", "start", "upstream"] as const)
    if (row[key] !== expected[key]) throw Error("Wrong context");
  if (!Array.isArray(row.edges) || row.edges.length !== expected.edges.length)
    throw Error("Incomplete route");
  const links = row.edges.map((item: unknown, i) =>
    edge(item, expected.edges[i]),
  );
  return {
    ...route,
    revision: label(row.revision),
    window: interval(row.window, 1439),
    links,
  };
}
export function clockLabel(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const t = minutes - days * 1440;
  const hhmm = [Math.floor(t / 60), t % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  if (!days) return hhmm;
  return hhmm + " (" + (days > 0 ? "+" : "−") + Math.abs(days) + " d)";
}

function branches(links: Link[]) {
  const children = new Map<string, number[]>();
  links.forEach(({ from }, index) => {
    const next = children.get(from) ?? [];
    next.push(index);
    children.set(from, next);
  });
  return children;
}
function checkTree(start: string, links: Link[], ids: Set<string>) {
  const seen = new Set([start]);
  const children = branches(links);
  for (const node of seen) {
    for (const index of children.get(node) ?? []) {
      const child = links[index].to;
      if (seen.has(child)) throw Error("Repeated downstream reach");
      seen.add(child);
    }
  }
  if (seen.size !== ids.size) throw Error("Disconnected network");
}
export function downstreamTemplate(
  route: Route,
  trace: Trace,
  date: string,
): Template {
  const { release, start, upstream } = route;
  const ids = new Set(
    Object.keys(trace).filter((id) => trace[id] !== "closed"),
  );
  if (upstream || !ids.has(start)) throw Error("Missing downstream origin");
  const links = route.links.filter(
    (edge) => ids.has(edge.from) && ids.has(edge.to),
  );
  checkTree(start, links, ids);
  return {
    release,
    start,
    upstream,
    date,
    revision: "",
    window: null,
    edges: links.map((link) => ({
      ...link,
      travel: null,
      source: "",
      records: [],
    })),
  };
}

type Access = "origin" | "open" | "closed" | "partial" | "unknown" | "conflict";
export type Passage = { steps: Step[]; status: Access; blockedAt?: string };
function assessment(steps: Step[]): Access {
  const conditions = new Set(
    steps.flatMap((step) => step.intervals.map(([, , status]) => status)),
  );
  if (conditions.has("conflict")) return "conflict";
  if (conditions.has("unknown") || steps.some((s) => s.intervals.length === 0))
    return "unknown";
  return conditions.has("closed") ? "partial" : "open";
}
function advance(
  previous: Passage,
  step: Step | undefined,
  to: string,
): Passage {
  if (previous.blockedAt) return previous;
  if (!step) throw Error("Missing passage");
  const steps = previous.steps.concat(step);
  if (step.intervals.length && step.intervals.every((s) => s[2] === "closed"))
    return { steps, status: "closed", blockedAt: to };
  return { steps, status: assessment(steps) };
}
export function passages(plan: Template, report: Report) {
  if (report.truncated || report.cycles)
    throw Error("Incomplete path calculation");
  const visits = new Map(report.steps.map((step) => [step.link, step]));
  const children = branches(plan.edges);
  const access = new Map<string, Passage>([
    [plan.start, { status: "origin", steps: [] }],
  ]);
  for (const [node, previous] of access) {
    for (const index of children.get(node) ?? []) {
      const to = plan.edges[index].to;
      access.set(to, advance(previous, visits.get(index), to));
    }
  }
  return access;
}
