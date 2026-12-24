import { clockLabel, template, timed } from "./logbook";
import { useLayoutEffect, useState } from "react";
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
export type Step = {
  link: number;
  path: string[];
  control: string | null;
  sources: string[];
  intervals: [number, number, keyof typeof labels][];
};
export type Report = { steps: Step[]; truncated: boolean; cycles: number };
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
          <Logbook
            key={date + target}
            date={date}
            query={query}
            steps={steps}
            names={names}
          />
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

type LocalQuery = ReturnType<typeof timed>;
type Names = Map<string, string>;
type LogProps = {
  onReport?: (report?: Report) => void;
  date: string;
  query: ReturnType<typeof pathQuery>;
  steps: Step[];
  names: Names;
};
export function LocalStep({
  step,
  query,
  names,
}: {
  step: Step;
  query: LocalQuery;
  names: Names;
}) {
  const link = query.links[step.link];
  return (
    <section className="passage">
      <strong>
        {names.get(link.from)} → {names.get(link.to)}
      </strong>
      {!step.intervals.length && (
        <p>Falta tiempo de viaje para evaluar este paso.</p>
      )}
      {step.intervals.map(([a, b, status]) => (
        <div key={a}>
          {clockLabel(a)} a {clockLabel(b)} · {labels[status]}
        </div>
      ))}
      {!!step.sources.length && (
        <small>Registros · {step.sources.join(", ")}</small>
      )}
      {link.travel && (
        <small>
          Viaje de {link.travel.join(" a ")} min · {link.source}
        </small>
      )}
    </section>
  );
}
function LocalReport({
  query,
  names,
  onReport,
}: {
  query: LocalQuery;
  names: Names;
  onReport: LogProps["onReport"];
}) {
  const { result, error } = useRequest<Report>(query);
  useLayoutEffect(() => {
    onReport?.(result);
    return () => onReport?.(undefined);
  }, [onReport, result]);
  if (error) return <p role="alert">No se pudo calcular la ventana local.</p>;
  if (!result) return <p role="status">Calculando…</p>;
  return (
    <>
      <p>
        Versión local · {query.revision}
        <br />
        {query.upstream ? "Llegada" : "Salida"} ·{" "}
        {query.window.map(clockLabel).join(" a ")}
      </p>
      <Warnings report={result} />
      {result.steps.map((step) => (
        <LocalStep step={step} key={step.link} query={query} names={names} />
      ))}
      {result.steps.length < query.links.length && (
        <p>El cálculo se detuvo antes del extremo elegido.</p>
      )}
      <p>
        Cada estado describe el control indicado. Un paso abierto no demuestra
        entrega de agua.
      </p>
    </>
  );
}
export function Logbook({ date, query, steps, names, onReport }: LogProps) {
  const [active, set] = useState<LocalQuery>();
  const [error, failed] = useState(false);
  const [busy, loading] = useState(false);
  if (steps.length !== 1) return null;
  const blank = template(query, steps[0].path, date);
  async function read(file: File) {
    set(undefined);
    failed(false);
    loading(true);
    try {
      if (file.size > 524288) throw Error("Too large");
      set(timed(JSON.parse(await file.text()), blank, query));
    } catch {
      failed(true);
    } finally {
      loading(false);
    }
  }
  return (
    <details className="logbook">
      <summary>Bitácora local de la ruta</summary>
      <p>
        {date} · Santiago. Carga los intervalos de operación y los tiempos de
        viaje con sus fuentes. La bitácora queda en esta vista. Los enlaces y
        las descargas públicas la omiten.
      </p>
      <a
        download="bitacora.json"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(blank, null, 2))
        }
      >
        Descargar plantilla
      </a>
      <p>
        Usa minutos desde las 00:00. En <code>window</code> indica el primer y
        último minuto de {query.upstream ? "llegada" : "salida"}. En{" "}
        <code>records</code> el fin de cada registro queda excluido.
      </p>
      <label>
        Abrir bitácora
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }}
        />
      </label>
      {error && (
        <p role="alert">
          Bitácora incompatible. Revisa ruta, fecha, versión, registros y tamaño
          máximo de 512 KiB.
        </p>
      )}
      {active && (
        <>
          <button onClick={() => set(undefined)}>Quitar bitácora</button>
          <LocalReport query={active} names={names} onReport={onReport} />
        </>
      )}
    </details>
  );
}
