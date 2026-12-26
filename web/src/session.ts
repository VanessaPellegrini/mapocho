import { useEffect, useState } from "react";
import { overview } from "./Map";
import { readView, sampleMode, type SampleMode, type Basin } from "./model";
import type { Camera } from "./terrain";
export const dates = Array.from({ length: 33 }, (_, index) =>
  new Date(Date.UTC(2026, 10, 23 + index)).toISOString().slice(0, 10),
);
export const format = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
function param(
  p: URLSearchParams,
  name: keyof Camera,
  min: number,
  max: number,
) {
  const value = Number(p.get(name) ?? overview[name]);
  return Number.isFinite(value) && value >= min && value <= max
    ? value
    : overview[name];
}
export function restore(basin: Basin) {
  const initial = readView(location.hash, basin.release);
  const p = new URLSearchParams(initial.stale ? "" : location.hash.slice(1));
  const date = p.get("date") || "";
  const coverage =
    p.get("coverage") === "true" && p.get("channels") !== "false";
  const samples = sampleMode(p.get("samples"));
  return {
    ...initial,
    irrigation: p.get("irrigation"),
    layers: {
      ...sampleLayers(samples, coverage),
      channels: p.get("channels") !== "false",
      labels: p.get("labels") !== "false",
    },
    science: p.get("science") === "true",
    upstream: p.get("up") === "true",
    date: dates.includes(date) ? date : dates.at(-1)!,
    cam: {
      x: param(p, "x", 0, 1024),
      y: param(p, "y", 0, 714),
      k: param(p, "k", 0.85, 80),
      angle: param(p, "angle", -10000, 10000),
      tilt: param(p, "tilt", 0, 0.95),
    },
  };
}
function sampleLayers(
  samples: SampleMode,
  coverage: boolean,
): Pick<Layers, "samples" | "coverage"> {
  if (coverage && samples !== "hidden")
    return { samples: "daily", coverage: true };
  return { samples, coverage: false };
}
export type Layers = {
  samples: SampleMode;
  coverage: boolean;
  channels: boolean;
  labels: boolean;
};
export function share(
  release: string,
  reach: string,
  date: string,
  up: boolean,
  cam: Camera,
  science: boolean,
  layers: Layers,
  irrigation?: string,
) {
  const url = new URL(location.origin + location.pathname);
  const p = new URLSearchParams({
    release,
    reach,
    date,
    up: String(up),
    science: String(science),
    channels: String(layers.channels),
    coverage: String(layers.coverage),
    samples: layers.samples,
    labels: String(layers.labels),
  });
  if (irrigation) p.set("irrigation", irrigation);
  for (const [key, value] of Object.entries(cam)) p.set(key, value.toFixed(4));
  url.hash = p.toString();
  return url.href;
}
export const engine = new Worker(new URL("./worker.ts", import.meta.url), {
  type: "module",
});
let id = 0;
export function useRequest<T>(task: object) {
  const [answer, set] = useState<{
    result?: T;
    error?: boolean;
    body?: string;
  }>({});
  const body = JSON.stringify(task);
  useEffect(() => {
    const seq = ++id;
    set({});
    const receive = ({ data }: MessageEvent) => {
      if (seq === data.seq)
        set({ body, result: data.result, error: data.kind === "error" });
    };
    engine.addEventListener("message", receive);
    engine.postMessage({ seq, ...JSON.parse(body) });
    return () => engine.removeEventListener("message", receive);
  }, [body]);
  return answer.body === body ? answer : {};
}
