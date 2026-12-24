import type { Irrigation } from "./IrrigationView";
import { pathFor, type Overlay } from "./overlay";
import type { Feature, Area, Intake } from "./irrigation";
import type { Point } from "./model";
import { project, elevation } from "./terrain";
type Context = CanvasRenderingContext2D;
function screen(state: Overlay, p: Point) {
  return project(state.view, p[0], p[1], elevation(state.terrain, p));
}
function boundary(area: Area, state: Overlay) {
  const path = new Path2D();
  for (const part of area.parts)
    for (const ring of part) {
      path.moveTo(...screen(state, ring[0]));
      for (const point of ring) path.lineTo(...screen(state, point));
      path.closePath();
    }
  return path;
}
function drawArea(ctx: Context, area: Area, state: Overlay, layer: Irrigation) {
  const path = boundary(area, state);
  const selected = area === layer.feature;
  ctx.fillStyle = selected ? "#00806099" : "#27845242";
  ctx.fill(path, "evenodd");
  if (selected || state.view.scale > 4) {
    ctx.strokeStyle = selected ? "#004430" : "#25604492";
    ctx.lineWidth = selected ? 2.5 : 0.7;
    ctx.stroke(path);
  }
  layer.paths.current.set(path, area);
}
export function fields(ctx: Context, state: Overlay, layer: Irrigation) {
  layer.paths.current.clear();
  if (!layer.enabled || !layer.inventory) return;
  ctx.save();
  for (const area of layer.inventory.zones) {
    drawArea(ctx, area, state, layer);
    if (layer.branch.areas.has(area.id))
      serviceOutline(ctx, area, state, layer.branch.focus?.areas);
  }
  ctx.restore();
}
function intake(ctx: Context, state: Overlay, layer: Irrigation, item: Intake) {
  const [x, y] = screen(state, item.point);
  const radius = item === layer.feature ? 7 : Math.min(5, 2 + state.view.scale);
  const path = new Path2D();
  path.rect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "white";
  ctx.fillStyle = item === layer.feature ? "#112031" : "#00604d";
  ctx.fill(path);
  ctx.stroke(path);
  layer.paths.current.set(path, item);
}
export function intakes(ctx: Context, state: Overlay, layer: Irrigation) {
  if (!layer.enabled || !layer.inventory) return;
  ctx.save();
  layer.branch.focus?.canals.forEach((canal) => {
    const path = pathFor(canal, state);
    ctx.lineJoin = "round";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#fff";
    ctx.stroke(path);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#5324a3";
    ctx.stroke(path);
  });
  for (const item of layer.inventory.intakes) intake(ctx, state, layer, item);
  works(ctx, state, layer);
  ctx.restore();
}
export function inspect(ctx: Context, layer: Irrigation, x: number, y: number) {
  ctx.save();
  ctx.resetTransform();
  const entry: [Path2D, Feature] | undefined = [...layer.paths.current]
    .reverse()
    .find(([p]) => ctx.isPointInPath(p, x, y, "evenodd"));
  ctx.restore();
  if (entry) layer.choose(entry[1]);
}

function serviceOutline(
  ctx: Context,
  area: Area,
  state: Overlay,
  focus?: Set<number>,
) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#1457b8";
  if (focus?.has(area.id)) {
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#5324a3";
  }
  ctx.stroke(boundary(area, state));
  ctx.restore();
}
function works(ctx: Context, state: Overlay, layer: Irrigation) {
  for (const work of layer.branch.sites) {
    if (work.layer === 1 && state.view.scale < 3 && work !== layer.feature)
      continue;
    const [x, y] = screen(state, work.point);
    const r = work === layer.feature ? 10 : 5;
    const path = new Path2D();
    path.moveTo(x, y - r);
    path.lineTo(x + r, y);
    path.lineTo(x, y + r);
    path.lineTo(x - r, y);
    path.closePath();
    ctx.fillStyle = "#923d13";
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "white";
    ctx.fill(path);
    ctx.stroke(path);
    layer.paths.current.set(path, work);
  }
}
