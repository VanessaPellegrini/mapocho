import { useEffect, useState } from "react";
import { visibleTiles, type ContextIndex, type Point } from "./model";
import { elevation, project, type View, type Terrain } from "./terrain";
type Category = "field" | "park" | "building" | "road" | "bridge";
type Tile = [Category, Point[]][];
const cache = new Map<string, Tile>();
const pigments = {
  road: "#ffffffed",
  bridge: "#455d68",
  park: "#95b9a1b3",
  field: "#cbbc8094",
  building: "#b1b8b8",
};
const priority: Category[] = ["field", "park", "road", "building", "bridge"];
async function getTile(key: string, signal: AbortSignal) {
  if (cache.has(key)) return;
  const res = await fetch("./data/tiles/" + key + ".json", { signal });
  if (!res.ok) throw Error("missing tile");
  const tile: Tile = await res.json();
  cache.set(key, tile);
  if (cache.size > 64) cache.delete(cache.keys().next().value!);
}
export function useTiles(view: View, index: ContextIndex | undefined) {
  const radius = (Math.hypot(view.w, view.h) / view.scale) * 0.8;
  const wanted =
    view.scale > 12 && index
      ? visibleTiles(index, [view.cam.x, view.cam.y], radius)
      : [];
  const key = wanted.join(",");
  const [version, update] = useState(0),
    [failed, mark] = useState(false);
  useEffect(() => {
    mark(false);
    if (!key) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      const outcomes = await Promise.allSettled(
        key.split(",").map((k) => getTile(k, abort.signal)),
      );
      if (abort.signal.aborted) return;
      mark(outcomes.some((o) => o.status === "rejected"));
      update((v) => v + 1);
    }, 150);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [key]);
  const detail =
    wanted.length === 0
      ? "none"
      : wanted.every((k) => cache.has(k))
        ? "loaded"
        : "loading";
  return { wanted, version, failed, detail };
}
function traceShape(
  painter: Path2D,
  points: Point[],
  terrain: Terrain,
  view: View,
) {
  const z = elevation(terrain, points[0]);
  painter.moveTo(...project(view, ...points[0], z));
  for (const p of points) painter.lineTo(...project(view, ...p, z));
}
export function contextMap(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
  view: View,
  tiles: string[],
) {
  if (!tiles.length) return;
  const paths = new Map(priority.map((kind) => [kind, new Path2D()]));
  for (const key of tiles)
    for (const [kind, line] of cache.get(key) ?? [])
      traceShape(paths.get(kind)!, line, terrain, view);
  for (const [kind, path] of paths) paint(ctx, path, kind);
}
function paint(ctx: CanvasRenderingContext2D, path: Path2D, kind: Category) {
  if (kind === "bridge" || kind === "road") {
    ctx.strokeStyle = pigments[kind];
    ctx.lineWidth = kind === "bridge" ? 2.6 : 1.3;
    ctx.stroke(path);
  } else {
    ctx.fillStyle = pigments[kind];
    ctx.fill(path);
  }
}
