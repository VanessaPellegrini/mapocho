import { useState } from "react";
import { pathQuery, type Reach } from "./model";
import { useRequest } from "./session";
import fixture from "../../fixtures/paths.json";

const labels = {
  open: "Abierta",
  closed: "Cerrada",
  unknown: "Sin registro",
  conflict: "Registros en conflicto",
  structural: "Conexión estructural",
};
type Step = {
  path: string[];
  control: string | null;
  sources: string[];
  intervals: [number, number, keyof typeof labels][];
};
type Report = { steps: Step[]; truncated: boolean; cycles: number };
function Warnings({ report }: { report: Report }) {
  return (
    <>
      {report.truncated && (
        <p role="alert">
          Se alcanzó el límite de cálculo. Faltan rutas por explorar.
        </p>
      )}
      {report.cycles > 0 && (
        <p>Recorridos circulares omitidos · {report.cycles}</p>
      )}
    </>
  );
}
interface Props {
  reach: Reach;
  matches: Reach[];
  items: Reach[];
  release: string;
  up: boolean;
  date: string;
}
function RouteList({
  steps,
  names,
}: {
  steps: Step[];
  names: Map<string, string>;
}) {
  const name = (id: string) => names.get(id) ?? id;
  return (
    <>
      {steps.map(({ path }, index) => (
        <section key={index}>
          <p>
            <b>{path.map(name).join(" → ")}</b>
          </p>
          {path.slice(1).map((target, i) => (
            <p key={target}>
              {name(path[i])} → {name(target)}
              <br />
              {["mapocho", "bajo", "sf"].includes(target)
                ? "Cauce cartografiado · OpenStreetMap"
                : "Origen declarado · CNR. Entrada sin verificar."}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}
function Explanation({ reach, matches, items, release, up, date }: Props) {
  const [target, choose] = useState(matches[0].id);
  const query = pathQuery(items, release, reach.id, up);
  const { result, error } = useRequest<Report>(query);
  const names = new Map(items.map((item) => [item.id, item.name]));
  const steps =
    result?.steps.filter((step) => step.path.at(up ? 0 : -1) === target) ?? [];
  return (
    <>
      <select
        aria-label="Extremo de la ruta"
        value={target}
        onChange={(event) => choose(event.target.value)}
      >
        {matches.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      {error && <p role="alert">No se pudo reconstruir el recorrido.</p>}
      <RouteList steps={steps} names={names} />
      <p>
        Sin horario de paso. Las flechas indican el sentido del agua incluso al
        consultar aguas arriba.
      </p>
      {result && (
        <>
          <Warnings report={result} />
          <a
            download="rutas-estructurales.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(
                JSON.stringify({ query, result, date, target }),
              )
            }
          >
            Descargar recorridos
          </a>
        </>
      )}
    </>
  );
}
export function Paths(props: Props) {
  const [open, setOpen] = useState(false);
  if (!props.matches.length) return null;
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Explicar recorrido</summary>
      {open && (
        <Explanation key={props.reach.id + String(props.up)} {...props} />
      )}
    </details>
  );
}
function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function Timetable({ report }: { report: Report }) {
  return (
    <>
      <Warnings report={report} />
      {report.steps.map((step, i) => (
        <section key={i} className="passage">
          <strong>
            {step.path.join(" → ")} · Control {step.control}
          </strong>
          {step.intervals.map(([a, b, status]) => (
            <div key={a}>
              {clock(a)} a {clock(b)} · {labels[status]}
            </div>
          ))}
          <small>
            Fuentes del ejemplo · {step.sources.join(", ") || "ninguna"}
          </small>
        </section>
      ))}
    </>
  );
}
export function WindowLab() {
  const [minute, setMinute] = useState(600);
  const [order, onlyOrder] = useState(false);
  const links = fixture.links.map((edge) =>
    order
      ? { ...edge, records: edge.records?.filter((r) => r.action === "order") }
      : edge,
  );
  const query = {
    ...fixture,
    links,
    revision: order ? "notice-only" : fixture.revision,
    window: [minute - 10, minute + 10],
  };
  const { result, error } = useRequest<Report>(query);
  return (
    <>
      <p>
        Desde A se puede llegar a F por dos rutas. El horario de cierre previsto
        para G es a las 10:00. El viaje de A a C tarda 10 minutos. La otra ruta
        pasa por J.
      </p>
      <label>
        Hora de llegada a A · {clock(minute)} ± 10 min
        <input
          type="range"
          min={550}
          max={700}
          step={5}
          value={minute}
          onChange={(e) => setMinute(+e.target.value)}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={order}
          onChange={(e) => onlyOrder(e.target.checked)}
        />{" "}
        Solo orden de cierre
      </label>
      <p>
        Cada horario corresponde al último control de la ruta. Una orden por sí
        sola deja el paso sin verificar.
      </p>
      {error && <p role="alert">No se pudo evaluar el paso.</p>}
      {result && (
        <>
          <Timetable report={result} />
          <a
            download="ventana-sintetica.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(query))
            }
          >
            Descargar entradas para Rust
          </a>
        </>
      )}
    </>
  );
}
