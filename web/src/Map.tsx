import {
  FlowButton,
  Playback,
  showRiverFlow,
  hitSamples,
  type SampleMark,
} from "./Playback";
import type { Layers as LayerOptions } from "./session";
import { fields, intakes, inspect } from "./fields";
import type { Irrigation } from "./IrrigationView";
import { contextMap, useTiles } from "./Context";
import { useEffect, useRef, useState } from "react";
import {
  Minus,
  Plus,
  LocateFixed,
  Compass,
  Layers,
  Mountain,
  RotateCw,
  Map as MapIcon,
} from "lucide-react";
import {
  createGpu,
  flat,
  type Camera,
  type Terrain,
  type View,
} from "./terrain";
import { overlay, type Overlay } from "./overlay";
import type { SampleEntry, Trace } from "./model";
export const overview: Camera = { x: 500, y: 386, k: 1, angle: 0, tilt: 0.53 };
type Props = {
  samples: SampleEntry[];
  openSamples: (ids: string[]) => void;
  play: boolean;
  date: string;
  options: LayerOptions;
  setOptions: (value: LayerOptions) => void;
  layer: Irrigation;
  terrain: Terrain;
  selected: string;
  trace: Trace;
  pick: (id: string) => void;
  cam: Camera;
  setCam: (camera: Camera) => void;
};
type Gpu = Awaited<ReturnType<typeof createGpu>>;
function drawBase(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  { cam, w, h, scale }: View,
) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-cam.angle);
  ctx.scale(scale, scale);
  ctx.drawImage(image, -cam.x, -cam.y);
  ctx.restore();
}
function size(canvas: HTMLCanvasElement, w: number, h: number, dpr: number) {
  if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
  if (canvas.height !== Math.round(h * dpr))
    canvas.height = Math.round(h * dpr);
}
function move(cam: Camera, s: number, dx: number, dy: number) {
  const x = dx / s,
    y = dy / s / Math.cos(cam.tilt),
    c = Math.cos(cam.angle),
    a = Math.sin(cam.angle);
  return {
    ...cam,
    x: Math.max(0, Math.min(1024, cam.x - x * c + y * a)),
    y: Math.max(0, Math.min(714, cam.y - x * a - y * c)),
  };
}
function pickLine(
  ctx: CanvasRenderingContext2D,
  paths: Map<string, Path2D>,
  x: number,
  y: number,
) {
  ctx.save();
  ctx.resetTransform();
  ctx.lineWidth = 12;
  const hit = [...paths]
    .reverse()
    .find(([, path]) => ctx.isPointInStroke(path, x, y));
  ctx.restore();
  return hit?.[0];
}
function render(
  canvas: HTMLCanvasElement,
  gpu: Gpu | undefined,
  base: HTMLCanvasElement,
  state: Overlay,
  tiles: string[],
  layer: Irrigation,
) {
  const { view } = state;
  const dpr = Math.min(window.devicePixelRatio, 2);
  const surface = canvas.previousElementSibling as HTMLCanvasElement;
  size(canvas, view.w, view.h, dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  if (gpu) {
    size(surface, view.w, view.h, dpr);
    gpu.draw(view);
  } else drawBase(ctx, base, view);
  contextMap(ctx, state.terrain, view, tiles);
  fields(ctx, state, layer);
  const lines = overlay(ctx, state);
  intakes(ctx, state, layer);
  return lines;
}
function useTerrain(terrain: Terrain) {
  const surface = useRef<HTMLCanvasElement>(null);
  const [gpu, setGpu] = useState<Gpu>();
  const [base] = useState(() => document.createElement("canvas"));
  useEffect(() => {
    const mask = flat(base, terrain);
    let stopped = false,
      resource: Gpu | undefined;
    createGpu(surface.current!, terrain, mask, () => setGpu(undefined))
      .then((r) => {
        if (stopped) r.dispose();
        else {
          resource = r;
          setGpu(r);
        }
      })
      .catch(() => setGpu(undefined));
    return () => {
      stopped = true;
      resource?.dispose();
    };
  }, [terrain, base]);
  return { surface, gpu, base };
}
function useSize(ref: React.RefObject<HTMLCanvasElement | null>) {
  const [size, set] = useState({ w: 1, h: 1 });
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) =>
      set({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    watcher.observe(ref.current!);
    return () => watcher.disconnect();
  }, [ref]);
  return size;
}
function zoom(k: number) {
  return Math.min(80, Math.max(0.85, k));
}
export function BasinMap({
  samples,
  openSamples,
  play,
  date,
  options,
  setOptions,
  layer,
  terrain,
  selected,
  trace,
  pick,
  cam,
  setCam,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w, h } = useSize(canvas),
    { surface, gpu, base } = useTerrain(terrain);
  const marks = useRef<SampleMark[]>([]);
  const hits = useRef(new Map<string, Path2D>());
  const { channels, labels, coverage } = options;
  const [menu, toggle] = useState(false);
  const [flowPaused, setFlowPaused] = useState(false);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const drag = useRef<{ x: number; y: number; cam: Camera }>(undefined);
  const scale = Math.min(w / 780, h / 570) * cam.k;
  const mode = gpu && cam.tilt > 0 ? gpu : undefined;
  const effective = mode ? cam : { ...cam, tilt: 0 };
  const tiles = useTiles(
    { w, h, scale, cam: effective },
    terrain.basin.context,
  );
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const view = { w, h, scale, cam: effective };
      hits.current = render(
        canvas.current!,
        mode,
        base,
        {
          date,
          view,
          terrain,
          selected,
          trace,
          channels,
          labels,
          showSites: options.samples !== "hidden",
          coverage: coverage && !layer.enabled,
        },
        tiles.wanted,
        layer,
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [
    date,
    cam,
    w,
    h,
    trace,
    coverage,
    options.samples,
    channels,
    labels,
    mode,
    selected,
    base,
    terrain,
    tiles.version,
    layer.enabled,
    layer.feature,
    layer.branch,
    layer.inventory,
  ]);
  const resize = (by: number) => setCam({ ...cam, k: zoom(cam.k * by) });
  const pan = (event: React.PointerEvent) => {
    const start = drag.current;
    if (!start) return;
    setCam(
      move(
        { ...start.cam, tilt: effective.tilt },
        scale,
        event.clientX - start.x,
        event.clientY - start.y,
      ),
    );
  };
  function choose(event: React.PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    drag.current = undefined;
    if (
      !start ||
      Math.hypot(start.x - event.clientX, start.y - event.clientY) > 5
    )
      return;
    const target = event.currentTarget,
      rect = target.getBoundingClientRect();
    const ctx = target.getContext("2d")!;
    const x = event.clientX - rect.left,
      y = event.clientY - rect.top;
    const found = hitSamples(ctx, marks.current, x, y);
    if (found.length) return openSamples(found);
    if (layer.enabled) return inspect(ctx, layer, x, y);
    const hit = pickLine(ctx, hits.current, x, y);
    if (hit) pick(hit);
  }
  return (
    <section
      data-detail={tiles.detail}
      className="map"
      aria-label="Mapa de la cuenca"
    >
      <canvas
        ref={surface}
        style={{ visibility: mode ? "visible" : "hidden" }}
        aria-hidden="true"
      />
      <canvas
        ref={canvas}
        aria-label="Mapa interactivo. También puedes elegir un tramo desde el buscador."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, cam };
        }}
        onPointerMove={pan}
        onPointerCancel={() => {
          drag.current = undefined;
        }}
        onPointerUp={choose}
        onWheel={(e) => resize(Math.exp(-e.deltaY * 0.0015))}
      />
      {(options.samples !== "hidden" || (play && showRiverFlow)) && (
        <Playback
          play={play}
          marks={marks}
          samples={samples}
          paused={flowPaused || reducedMotion}
          terrain={terrain}
          view={{ w, h, scale, cam: effective }}
          channels={channels}
        />
      )}
      <div className="maptools">
        <button title="Ver toda la cuenca" onClick={() => setCam(overview)}>
          <LocateFixed />
        </button>
        <button title="Acercar" onClick={() => resize(1.55)}>
          <Plus />
        </button>
        <button title="Alejar" onClick={() => resize(0.65)}>
          <Minus />
        </button>
        <button
          title="Rotar 30 grados"
          onClick={() => setCam({ ...cam, angle: cam.angle + Math.PI / 6 })}
        >
          <RotateCw />
        </button>
        <button
          title="Orientar al norte"
          onClick={() => setCam({ ...cam, angle: 0 })}
        >
          <Compass
            style={{
              transform:
                "rotate(" + (-45 - (cam.angle * 180) / Math.PI) + "deg)",
            }}
          />
        </button>
        {play && !reducedMotion && (
          <FlowButton
            paused={flowPaused}
            toggle={() => setFlowPaused((value) => !value)}
          />
        )}
        <button
          title="Capas"
          onClick={() => toggle(!menu)}
          aria-expanded={menu}
        >
          <Layers />
        </button>
      </div>
      {menu && (
        <div className="layerMenu">
          <label>
            <input
              type="checkbox"
              checked={layer.enabled}
              onChange={(event) => {
                layer.toggle(event.target.checked);
                toggle(false);
              }}
            />{" "}
            Áreas de riego y bocatomas
          </label>
          <label>
            <input
              type="checkbox"
              checked={channels}
              onChange={() =>
                setOptions({ ...options, channels: !channels, coverage: false })
              }
            />{" "}
            Canales
          </label>
          <label>
            <input
              type="checkbox"
              checked={coverage}
              disabled={layer.enabled}
              onChange={() =>
                setOptions({
                  ...options,
                  channels: true,
                  coverage: !coverage,
                  samples: "daily",
                })
              }
            />{" "}
            Muestras por canal
          </label>
          <label>
            <input
              type="checkbox"
              checked={labels}
              onChange={() => setOptions({ ...options, labels: !labels })}
            />{" "}
            Nombres
          </label>
          {gpu && (
            <label>
              Inclinación
              <input
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={cam.tilt}
                onChange={(e) => setCam({ ...cam, tilt: +e.target.value })}
              />
            </label>
          )}
        </div>
      )}
      <button
        className="terrain"
        title={gpu ? "Cambiar relieve" : "Vista plana · WebGPU no disponible"}
        disabled={!gpu}
        onClick={() => setCam({ ...cam, tilt: mode ? 0 : overview.tilt })}
      >
        {mode ? <Mountain /> : <MapIcon />}
        {mode ? "3D" : "2D"}
      </button>
      {tiles.detail === "loading" && (
        <small role="status" className="detailStatus">
          {tiles.failed ? "Detalle local incompleto" : "Cargando detalle…"}
        </small>
      )}
      <div className="scale">
        <span style={{ width: scaleBar(scale) * scale * 5 }} />
        {scaleBar(scale)} km
      </div>
      <small className="credit">
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>{" "}
        ·{" "}
        <a
          href="https://ide.minagri.gob.cl/descarga-de-capas-shp/aguas-continentales/"
          target="_blank"
          rel="noreferrer"
        >
          CNR
        </a>{" "}
        ·{" "}
        <a
          href="https://registry.opendata.aws/terrain-tiles/"
          target="_blank"
          rel="noreferrer"
        >
          Terrain Tiles
        </a>
      </small>
    </section>
  );
}
function scaleBar(scale: number) {
  return [20, 10, 5, 2, 1, 0.5, 0.2].find((km) => km * scale * 5 < 95) ?? 0.1;
}
