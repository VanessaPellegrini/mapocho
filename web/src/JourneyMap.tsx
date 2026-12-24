import { useMemo } from "react";
import { flat, type Terrain } from "./terrain";
import {
  operations,
  position,
  registration,
  type Episode,
  type Profile,
} from "./incident";
import type { Point } from "./model";

export type Frame = {
  span: [number, number] | null;
  stops: [number, number][];
};
export function km(m: number) {
  return (
    (m / 1000).toLocaleString("es-CL", { maximumFractionDigits: 1 }) + " km"
  );
}

export function Relief({ terrain }: { terrain: Terrain }) {
  const image = useMemo(() => {
    const canvas = document.createElement("canvas");
    flat(canvas, terrain);
    return canvas.toDataURL();
  }, [terrain]);
  return (
    <image
      width={terrain.basin.width}
      height={terrain.basin.height}
      href={image}
    />
  );
}
export function riverLine(points: Point[]) {
  return points.map((p) => p.join(",")).join(" ");
}
function Band({ path, span }: { path: Profile; span: [number, number] }) {
  const [from, to] = span;
  const tail = position(path.points, path.chain, from);
  const head = position(path.points, path.chain, to);
  const a = path.chain.findIndex((d) => d > from);
  const b = path.chain.findIndex((d) => d >= to);
  const points = [tail, ...path.points.slice(a, b), head];
  return (
    <g className="journeySpan" data-head={Math.round(to)}>
      <polyline
        points={riverLine(points)}
        stroke="#d44713"
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={tail[0]}
        cy={tail[1]}
        r="6"
        fill="white"
        stroke="#d44713"
        strokeWidth="3"
      />
      <circle
        cx={head[0]}
        cy={head[1]}
        r="9"
        stroke="white"
        strokeWidth="3"
        fill="#d44713"
      />
    </g>
  );
}
const offsets = [
  [8, -15],
  [-22, -24],
  [-20, 35],
  [-20, -24],
  [16, 19],
  [13, 44],
  [-12, 40],
  [10, -24],
];
type Pins = {
  path: Profile;
  episode: Episode;
  at: number;
  focus: (index: number) => void;
  selected: number;
};
function Stations({ path, episode, at, focus, selected }: Pins) {
  return (
    <>
      {path.stops.map((s, i) => {
        const [x, y] = s.point ?? s.vertex;
        const op = operations.find(
          (o) => o.intake !== undefined && o.intake === s.intake,
        );
        const logged = op && registration(op, episode, at).startsWith("Cese");
        const [dx, dy] = offsets[i];
        return (
          <g
            key={s.name}
            transform={`translate(${x} ${y})`}
            className="journeyPin"
            onClick={() => focus(i)}
          >
            <title>
              {s.name} · {km(s.distance)}
            </title>
            {i === selected && (
              <circle r="16" fill="none" stroke="#102f47" strokeWidth="2" />
            )}
            <circle r="15" fill="transparent" />
            {op ? (
              <rect
                x="-7"
                y="-7"
                width="14"
                height="14"
                rx="2"
                stroke="#5b2794"
                strokeWidth="3"
                fill={logged ? "#7135ae" : "white"}
              />
            ) : (
              <circle r="4" fill="#143447" stroke="white" strokeWidth="2" />
            )}
            <text x={dx} y={dy} textAnchor="middle">
              {s.name}
            </text>
          </g>
        );
      })}
    </>
  );
}
type Props = Pins & {
  terrain: Terrain;
  frame?: Frame;
  jump: (time: string) => void;
};
function Register({
  episode,
  at,
  jump,
}: Pick<Props, "episode" | "at" | "jump">) {
  return (
    <div className="mapRegister">
      <strong>Ceses · 25 nov</strong>
      {operations.map((o) => {
        const time = o.time;
        if (!time) return null;
        const status = registration(o, episode, at);
        return (
          <button
            key={o.name}
            title={status}
            data-status={status}
            aria-label={"Ir al cierre de " + o.name}
            onClick={() => jump(time)}
          >
            <span>{o.name}</span>
            <b>{time}</b>
          </button>
        );
      })}
      <div>
        Las Mercedes · 19 dic <br />· sin hora
      </div>
    </div>
  );
}
export function JourneyMap({ terrain, frame, jump, ...pins }: Props) {
  const { path } = pins;
  const base = useMemo(() => riverLine(path.points), [path]);
  const rivers = useMemo(
    () => terrain.basin.rivers.flatMap((r) => r.lines.map(riverLine)),
    [terrain],
  );
  const plant = terrain.basin.inspection.sites.find((s) => s.id === "N");
  return (
    <div className="journeyMap">
      <svg
        role="img"
        aria-label="Desde San Francisco por el Mapocho y el Maipo al Pacífico. Los extremos naranjos delimitan el intervalo simulado."
        viewBox="108 135 736 454"
      >
        <Relief terrain={terrain} />
        {rivers.map((line, i) => (
          <polyline
            key={i}
            points={line}
            fill="none"
            stroke="#6c98aa"
            strokeWidth="2"
          />
        ))}
        <polyline points={base} stroke="white" strokeWidth="7" fill="none" />
        <polyline points={base} stroke="#075acd" strokeWidth="4" fill="none" />
        {frame?.span && <Band path={path} span={frame.span} />}
        {plant && (
          <g transform={`translate(${plant.point.join(" ")})`}>
            <circle r="6" fill="#183947" />
            <text x="-11" y="3" textAnchor="end">
              Los Bronces
            </text>
          </g>
        )}
        <text x="745" y="250" textAnchor="end">
          San Francisco
        </text>
        <text x="592" y="294" className="waterway" textAnchor="end">
          Mapocho
        </text>
        <text x="290" y="470" className="waterway">
          Maipo
        </text>
        <Stations {...pins} />
      </svg>
      <Register episode={pins.episode} at={pins.at} jump={jump} />
      <div className="journeyKey">
        <span>Recorrido posible</span>
        <span>Ventana simulada</span>
        <span>Captación con antecedente</span>
      </div>
    </div>
  );
}
