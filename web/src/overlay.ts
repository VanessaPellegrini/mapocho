import { sampled } from "./monitoring";
import { fieldReport } from "./model";
import { elevation, project, type Terrain, type View } from "./terrain";
import type { Reach, Point, Trace } from "./model";
export const places: [string, number, number][] = [
  ["Santiago", 623, 346],
  ["San Antonio", 179, 433],
  ["Melipilla", 363, 487],
  ["El Monte", 468, 484],
  ["Los Bronces", 795, 180],
  ["Lo Barnechea", 684, 296],
  ["Peñaflor", 501, 441],
  ["Pudahuel", 572, 353],
];
const rivers = [
  ["Río San Francisco", 755, 272],
  ["Estero Dolores", 766, 209],
  ["Río Mapocho", 570, 321],
  ["Río Maipo", 318, 555],
] as const;
export interface Overlay {
  date: string;
  view: View;
  terrain: Terrain;
  trace: Trace;
  selected: string;
  showSites: boolean;
  coverage: boolean;
  channels: boolean;
  labels: boolean;
}
type Context = CanvasRenderingContext2D;
type Projection = Pick<Overlay, "view" | "terrain">;
function locate({ view, terrain }: Projection, p: Point) {
  return project(view, p[0], p[1], elevation(terrain, p));
}
export function pathFor(reach: Reach, state: Projection) {
  const path = new Path2D();
  for (const line of reach.lines) {
    path.moveTo(...locate(state, line[0]));
    for (const point of line) path.lineTo(...locate(state, point));
  }
  return path;
}
function stroke(ctx: Context, path: Path2D, width: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}
function renderReach(ctx: Context, state: Overlay, reach: Reach) {
  const path = pathFor(reach, state);
  const active = reach.id === state.selected;
  const channel = reach.parent !== undefined;
  const width = channel ? 1.8 : 3.3;
  const tint = state.trace[reach.id] ? "#1064f2" : "#558ba4";
  if (active) stroke(ctx, path, 8, "#ffffffe0");
  stroke(ctx, path, active ? 4.5 : width, active ? "#003fc4" : tint);
  return path;
}
function label(
  ctx: Context,
  state: Overlay,
  name: string,
  p: Point,
  river = false,
) {
  const [x, y] = locate(state, p);
  ctx.textAlign = "center";
  ctx.font = river
    ? "italic 600 13px Georgia"
    : name === "Santiago"
      ? "800 18px Manrope Variable"
      : "750 12px Manrope Variable";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#fcfcf5df";
  ctx.fillStyle = river ? "#115cd5" : "#203f49";
  const margin = ctx.measureText(name).width / 2 + 8;
  const textX = Math.min(state.view.w - margin, Math.max(margin, x));
  if (x < 0 || x > state.view.w) return;
  ctx.strokeText(name, textX, y - 9);
  ctx.fillText(name, textX, y - 9);
  if (river) return;
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.fill();
}
function labels(ctx: Context, state: Overlay) {
  for (const [name, x, y] of places) {
    if (suppress(name, state.view.scale)) continue;
    label(ctx, state, name, [x, y]);
  }
  if (state.view.scale > 1)
    for (const [name, x, y] of rivers) label(ctx, state, name, [x, y], true);
}
export function overlay(ctx: Context, state: Overlay) {
  const { basin } = state.terrain;
  const visible = [
    ...basin.rivers,
    ...basin.canals.filter((c) => state.channels || c.id === state.selected),
  ];
  const hits = new Map<string, Path2D>();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  visible.sort(
    (a, b) => Number(a.id === state.selected) - Number(b.id === state.selected),
  );
  const samples = state.coverage
    ? sampled(basin.monitoring, state.date)
    : undefined;
  for (const r of visible) hits.set(r.id, drawLine(ctx, state, r, samples));
  if (state.labels) labels(ctx, state);
  if (state.showSites) markSites(ctx, state);
  return hits;
}

function suppress(name: string, scale: number) {
  if (scale < 0.9 && name === "El Monte") return true;
  return scale < 1.3 && ["Peñaflor", "Pudahuel", "Lo Barnechea"].includes(name);
}

function markSites(ctx: Context, state: Overlay) {
  const report = fieldReport(
    state.terrain.basin.inspection,
    state.selected,
    state.date,
  );
  if (!report || state.view.scale < 10) return;
  ctx.save();
  ctx.font = "bold 11px Manrope Variable";
  ctx.textAlign = "center";
  ctx.lineWidth = 2;
  const compact = state.view.scale * Math.cos(state.view.cam.tilt) < 37;
  for (const site of report.sites) {
    const [x, y] = locate(state, site.point);
    ctx.beginPath();
    ctx.arc(x, y, compact ? 3 : 10, 0, 2 * Math.PI);
    ctx.fillStyle = site.ph === null ? "#4c344b" : "#18334a";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.stroke();
    ctx.fillStyle = "white";
    if (!compact) ctx.fillText(site.id, x, y + 4);
  }
  ctx.restore();
}

function drawLine(
  ctx: Context,
  state: Overlay,
  reach: Reach,
  samples?: Set<string>,
) {
  if (!samples || reach.parent === undefined)
    return renderReach(ctx, state, reach);
  const path = pathFor(reach, state);
  const active = reach.id === state.selected;
  const measured = samples.has(reach.id);
  ctx.save();
  if (active) stroke(ctx, path, 8, "#fff");
  if (!measured) ctx.setLineDash([5, 5]);
  stroke(ctx, path, active ? 4.5 : 2.5, measured ? "#6634a5" : "#435565");
  ctx.restore();
  return path;
}
