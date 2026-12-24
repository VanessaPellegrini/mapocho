import { useEffect, useMemo, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { route, follow, type Point, type Reach } from "./model";
import { overview } from "./Map";
import type { Camera } from "./terrain";
export function Tour({
  rivers,
  reference,
  setCam,
  finish,
}: {
  rivers: Reach[];
  reference: Point;
  setCam: (cam: Camera) => void;
  finish: () => void;
}) {
  const points = useMemo(() => route(rivers, reference), [rivers, reference]);
  const [step, setStep] = useState(0),
    [speed, setSpeed] = useState(1);
  const [paused, stop] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    if (!points.length) return;
    const [x, y] = follow(points, step / 600);
    setCam({ ...overview, x, y, k: 3 });
    if (paused || step === 600) return;
    const id = setTimeout(() => setStep(Math.min(600, step + speed)), 60);
    return () => clearTimeout(id);
  }, [paused, step, speed, points, setCam]);
  const finished = step === 600;
  function toggle() {
    if (finished) setStep(0);
    stop(!finished && !paused);
  }
  return (
    <div className="flight">
      {points.length ? (
        <>
          <button
            aria-label={
              finished
                ? "Repetir vuelo"
                : paused
                  ? "Reanudar vuelo"
                  : "Pausar vuelo"
            }
            onClick={toggle}
          >
            {paused || finished ? <Play /> : <Pause />}
          </button>
          <input
            aria-label="Recorrido cordillera a costa"
            type="range"
            value={step}
            max={600}
            onChange={(e) => setStep(+e.target.value)}
          />
          <button onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}>
            {speed}×
          </button>
        </>
      ) : (
        <p>Recorrido incompleto en esta versión.</p>
      )}
      <button onClick={finish} aria-label="Salir del recorrido">
        <X />
      </button>
    </div>
  );
}
