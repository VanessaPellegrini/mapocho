import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import {
  measurement,
  route,
  type Basin,
  type Point,
  type SampleEntry,
} from "./model";
import { pathFor } from "./overlay";
import { sampled } from "./monitoring";
import { elevation, project, type Terrain, type View } from "./terrain";

export const showRiverFlow = import.meta.env.VITE_SHOW_RIVER_FLOW === "true";

export function dayNote(basin: Basin, date: string) {
  const reading = measurement("mapocho", date);
  if (reading) {
    const fraction =
      reading.fraction === "disuelto" ? "disuelto" : "sin fracción indicada";
    return `San Enrique · Mn ${fraction} · ${reading.value.toLocaleString("es-CL")} mg/L`;
  }
  if (date === basin.inspection.date)
    return "Los Bronces · Inspección y muestras de pH";
  const matches = sampled(basin.monitoring, date);
  if (matches.size)
    return `ACHIPIA · ${matches.size} canales asociados por nombre`;
}

type Context = CanvasRenderingContext2D;
function arrow(ctx: Context, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(2, 0);
  ctx.lineTo(-4, 4);
  ctx.strokeStyle = "#003b84";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = "#a0fff4";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

// Space arrows in screen pixels. Their phase is independent of calendar time.
function directions(ctx: Context, points: Point[], offset: number) {
  let next = offset;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const dx = points[i][0] - x,
      dy = points[i][1] - y;
    const length = Math.hypot(dx, dy);
    while (next < length) {
      arrow(
        ctx,
        x + (dx * next) / length,
        y + (dy * next) / length,
        Math.atan2(dy, dx),
      );
      next += 52;
    }
    next -= length;
  }
}

export type SampleMark = {
  id: string;
  newest: boolean;
  path: Path2D;
  point?: Point;
};

function sampleMarks(
  entries: SampleEntry[],
  terrain: Terrain,
  view: View,
  channels: boolean,
) {
  const latest = entries[0]?.date;
  const marks: SampleMark[] = [];
  for (const entry of entries) {
    const base = { id: entry.id, newest: entry.date === latest };
    if (entry.kind === "field") {
      const p = entry.site.point;
      const point = project(view, ...p, elevation(terrain, p));
      const path = new Path2D();
      path.arc(...point, view.scale >= 37 ? 10 : 6, 0, Math.PI * 2);
      marks.push({ ...base, path, point });
    } else if (entry.kind === "canal" && channels) {
      const canal = terrain.basin.canals.find(
        (c) => c.id === entry.station.canal,
      );
      if (canal)
        marks.push({ ...base, path: pathFor(canal, { terrain, view }) });
    }
  }
  return marks.reverse();
}

export function hitSamples(
  ctx: Context,
  marks: SampleMark[],
  x: number,
  y: number,
) {
  ctx.save();
  ctx.resetTransform();
  ctx.lineWidth = 14;
  const ids = marks
    .filter(({ point, path }) =>
      point
        ? Math.hypot(point[0] - x, point[1] - y) <= 12
        : ctx.isPointInStroke(path, x, y),
    )
    .map((mark) => mark.id);
  ctx.restore();
  return ids.reverse();
}

function observations(ctx: Context, marks: SampleMark[], view: View) {
  ctx.save();
  for (const { newest, path, point, id } of marks) {
    ctx.globalAlpha = newest ? 1 : 0.58;
    ctx.strokeStyle = "#6634a5";
    ctx.lineWidth = newest ? 5 : 3.5;
    if (point) {
      ctx.fillStyle = "#6634a5";
      ctx.fill(path);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      if (view.scale >= 37) {
        ctx.font = "bold 11px Manrope Variable";
        ctx.textAlign = "center";
        ctx.fillStyle = "white";
        ctx.fillText(id, point[0], point[1] + 4);
      }
    }
    ctx.stroke(path);
  }
  ctx.restore();
}

export function FlowButton({
  paused,
  toggle,
}: {
  paused: boolean;
  toggle: () => void;
}) {
  if (!showRiverFlow) return null;
  const label = paused ? "Reanudar flujo" : "Pausar flujo";
  return (
    <button
      className="flowButton"
      title={label}
      aria-label={label}
      onClick={toggle}
    >
      {paused ? <Play /> : <Pause />}
    </button>
  );
}

export function Playback({
  terrain,
  view,
  play,
  samples,
  marks,
  channels,
  paused,
}: {
  terrain: Terrain;
  view: View;
  play: boolean;
  samples: SampleEntry[];
  marks: { current: SampleMark[] };
  channels: boolean;
  paused: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const { basin } = terrain;
  const course = useMemo(
    () => (showRiverFlow ? route(basin.rivers) : []),
    [basin],
  );
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const dpr = Math.min(devicePixelRatio, 2);
    el.width = Math.round(view.w * dpr);
    el.height = Math.round(view.h * dpr);
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const screen = (p: Point) => project(view, ...p, elevation(terrain, p));
    const points = course.map(screen);
    marks.current = sampleMarks(samples, terrain, view, channels);
    let previous = performance.now();
    let request = 0;
    function paint(now: number) {
      ctx.clearRect(0, 0, view.w, view.h);
      observations(ctx, marks.current, view);
      if (!play || !showRiverFlow) return;
      elapsed.current += Math.max(0, now - previous);
      previous = now;
      directions(ctx, points, (elapsed.current * 0.038) % 52);
      if (!paused) request = requestAnimationFrame(paint);
    }
    paint(previous);
    return () => {
      cancelAnimationFrame(request);
      marks.current = [];
    };
  }, [terrain, view, course, play, samples, marks, channels, paused]);
  return <canvas ref={canvas} aria-hidden="true" className="flowArrows" />;
}
