import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { measurement, route, type Basin, type Point } from "./model";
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

function observations(
  ctx: Context,
  terrain: Terrain,
  view: View,
  date: string,
) {
  const { basin } = terrain;
  if (date !== basin.inspection.date) return;
  for (const site of basin.inspection.sites) {
    if (site.ph === null) continue;
    const [x, y] = project(view, ...site.point, elevation(terrain, site.point));
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fillStyle = "#6634a5";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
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
  date,
  channels,
  paused,
}: {
  terrain: Terrain;
  view: View;
  date: string;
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
    const matches = sampled(basin.monitoring, date);
    const measured = new Path2D();
    if (channels)
      for (const c of basin.canals.filter((c) => matches.has(c.id))) {
        for (const line of c.lines) {
          measured.moveTo(...screen(line[0]));
          for (const p of line) measured.lineTo(...screen(p));
        }
      }
    let previous = performance.now();
    let request = 0;
    function paint(now: number) {
      ctx.clearRect(0, 0, view.w, view.h);
      ctx.strokeStyle = "#6634a5";
      ctx.lineWidth = 5;
      ctx.stroke(measured);
      observations(ctx, terrain, view, date);
      if (!showRiverFlow) return;
      elapsed.current += Math.max(0, now - previous);
      previous = now;
      directions(ctx, points, (elapsed.current * 0.038) % 52);
      if (!paused) request = requestAnimationFrame(paint);
    }
    paint(previous);
    return () => cancelAnimationFrame(request);
  }, [terrain, basin, view, course, date, channels, paused]);
  return <canvas ref={canvas} aria-hidden="true" className="flowArrows" />;
}
