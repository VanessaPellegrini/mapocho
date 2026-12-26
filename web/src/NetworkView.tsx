import { Supply, waterSource } from "./Supply";
import { useState } from "react";
import { type Basin, type Reach, bounds, pathQuery } from "./model";
import {
  clockLabel,
  downstreamTemplate,
  timed,
  passages,
  type Passage,
} from "./logbook";
import { canalDeliveries, type Delivery } from "./irrigation";
import type { Irrigation } from "./IrrigationView";
import { display, sampledCode, surveyOn } from "./monitoring";
import { labels } from "./MonitoringView";
import { LocalStep, type Report } from "./Paths";
import { format, useRequest } from "./session";
import type { Camera } from "./terrain";

type Log = ReturnType<typeof timed>;
type Plan = ReturnType<typeof downstreamTemplate>;
type Props = {
  basin: Basin;
  date: string;
  reach: Reach;
  layer: Irrigation;
  verdict: Record<Delivery["status"], string>;
  setCam: (value: Camera) => void;
};
type Row = {
  canal: Reach;
  passage?: Passage;
  deliveries: Delivery[];
  code?: string;
};
type Network = Props & { plan: Plan; names: Map<string, string> };
const states = {
  origin: "Punto de partida",
  closed: "Recorrido interrumpido",
  open: "Controles abiertos",
  partial: "Cierre parcial en el tiempo",
  conflict: "Operación contradictoria",
  unknown: "Paso sin verificar",
};
function namesFor(basin: Basin) {
  return new Map([...basin.rivers, ...basin.canals].map((c) => [c.id, c.name]));
}

function Sample({
  row,
  basin,
  date,
}: {
  row: Row;
  basin: Basin;
  date: string;
}) {
  const [key, choose] = useState("Mn");
  const { monitoring: m } = basin;
  const day = surveyOn(m, date);
  if (!row.code || !day)
    return <p>Sin muestra asignada a este canal ese día.</p>;
  const { samples } = day.stations[row.code];
  return (
    <section className="localSample">
      <b>
        {row.code} · {samples.map((s) => s.time).join(" y ")}
      </b>
      <small>Coincidencia por nombre · ANAM · Agua</small>
      <label>
        Parámetro del canal
        <select value={key} onChange={(e) => choose(e.target.value)}>
          {Object.keys(m.units)
            .filter((k) => samples.some((s) => k in s.values))
            .map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
        </select>
      </label>
      <div className="localReadings">
        {samples.map((s) => (
          <div key={s.time}>
            <a
              target="_blank"
              rel="noreferrer"
              href={s.source + "#page=" + s.page}
            >
              {s.time} · Minuta {s.report}
            </a>
            <div>
              <b>{display(s.values[key])}</b>{" "}
              {s.values[key] !== undefined && m.units[key]}
            </div>
          </div>
        ))}
      </div>
      <small>
        ACHIPIA · {format(day.issued)}. Sin ubicación precisa ni evaluación del
        área.
      </small>
    </section>
  );
}

function frame(items: Reach[]): Camera {
  const box = bounds(items);
  const { width, height } = document
    .querySelector(".map")!
    .getBoundingClientRect();
  const base = Math.min(width / 780, height / 570);
  // Leave the toolbar and the two-line field legend outside the fitted extent.
  const top = matchMedia("(max-width:780px)").matches ? 108 : 80;
  const bottom = matchMedia("(max-width:780px)").matches ? 150 : 190;
  const fitX = (width - 94) / Math.max(box.width, 1);
  const fitY = Math.max(60, height - top - bottom) / Math.max(box.height, 1);
  const k = Math.min(65, Math.min(fitX, fitY) / base);
  return {
    x: box.x,
    y: box.y + (bottom - top) / (2 * base * k),
    k,
    angle: 0,
    tilt: 0,
  };
}

function Pin({
  canal,
  group,
  layer,
  setCam,
}: Pick<Props, "layer" | "setCam"> & { canal: Reach; group: Row[] }) {
  function center(items: Reach[]) {
    layer.mark(items);
    setCam(frame(items));
  }
  return (
    <>
      {group.length > 1 && (
        <button
          className="compare"
          onClick={() => center(group.map((row) => row.canal))}
        >
          Ver grupo en el mapa
        </button>
      )}
      <button className="compare" onClick={() => center([canal])}>
        Centrar ramal
      </button>
      {layer.branch.focus && (
        <small>
          Trazo destacado en violeta. El contorno punteado identifica áreas con
          vínculo local en el grupo. No indica contaminación.
        </small>
      )}
    </>
  );
}
function Access({
  row,
  query,
  names,
}: {
  row: Row;
  query: Log;
  names: Network["names"];
}) {
  const passage = row.passage!;
  return (
    <section className="networkAccess">
      <b>{states[passage.status]}</b>
      {passage.blockedAt && (
        <p>
          Interrupción en {names.get(passage.blockedAt)} para la ventana
          evaluada. Los controles posteriores quedan sin evaluar.
        </p>
      )}
      {passage.status === "origin" && (
        <p>
          El recorrido empieza dentro del canal. Su entrada queda fuera de esta
          consulta.
        </p>
      )}
      {passage.steps.map((step) => (
        <LocalStep key={step.link} query={query} names={names} step={step} />
      ))}
    </section>
  );
}
function filterRows(rows: Row[], group: string) {
  if (group === "all") return rows;
  if (group === "samples") return rows.filter((row) => row.code);
  if (group === "areas") return rows.filter((row) => row.deliveries.length);
  return rows.filter((row) => row.passage?.status === group);
}
function Browse({
  rows,
  query,
  ...props
}: Network & { rows: Row[]; query?: Log }) {
  const [group, filter] = useState("all");
  const [id, pick] = useState("");
  const [source, chooseSource] = useState("");
  const sources = new Set(rows.map((r) => r.canal.source));
  const list = filterRows(rows, group).filter(
    (r) => !source || r.canal.source === source,
  );
  const row = list.find((r) => r.canal.id === id) ?? list[0];
  function select(next: string) {
    props.layer.mark();
    pick(next);
  }
  return (
    <div className="networkResult">
      <label>
        Fuente de agua
        <select
          value={source}
          onChange={(e) => {
            select("");
            chooseSource(e.target.value);
          }}
        >
          <option value="">Todas las fuentes de la ruta</option>
          {Array.from(
            sources,
            (key) =>
              key && (
                <option value={key} key={key}>
                  {waterSource(key)}
                </option>
              ),
          )}
        </select>
      </label>
      <label>
        Filtrar ramales
        <select
          value={group}
          onChange={(e) => {
            select("");
            filter(e.target.value);
          }}
        >
          <option value="all">Todos</option>
          <option value="samples">Con muestra del día</option>
          <option value="areas">Con área vinculada</option>
          {query &&
            Object.entries(states).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
        </select>
      </label>
      <small role="status">
        {list.length} de {rows.length} canales
      </small>
      {row && (
        <>
          <label>
            Canal de la consulta
            <select
              value={row.canal.id}
              onChange={(e) => select(e.target.value)}
            >
              {list.map(({ canal }) => (
                <option key={canal.id} value={canal.id}>
                  {canal.name} · {canal.id.slice(10)}
                </option>
              ))}
            </select>
          </label>
          <Supply canal={row.canal} />
          <Pin {...props} canal={row.canal} group={list} />
          {query ? (
            <Access row={row} query={query} names={props.names} />
          ) : (
            <small>
              Operación sin evaluar. Carga una bitácora para consultar los
              controles.
            </small>
          )}
          <Sample
            key={props.date}
            row={row}
            basin={props.basin}
            date={props.date}
          />
          <b>Riego · {row.deliveries.length} áreas vinculadas</b>
          {row.deliveries.map((d) => (
            <div key={d.area}>
              Área {d.area} · {props.verdict[d.status]}
            </div>
          ))}
          <small>
            Las entregas provienen de los registros locales. Pueden corresponder
            a agua que ingresó antes. Una muestra del canal no determina la
            exposición del área.
          </small>
        </>
      )}
    </div>
  );
}

function rowsFor(
  { basin, date, layer }: Props,
  access?: Map<string, Passage>,
): Row[] {
  const byCanal = canalDeliveries(layer.branch.areas);
  return basin.canals
    .filter((c) => layer.branch.trace[c.id])
    .map((canal) => ({
      canal,
      passage: access?.get(canal.id),
      deliveries: byCanal.get(canal.id) ?? [],
      code: sampledCode(basin.monitoring, canal.id, date),
    }));
}
function Evaluated({ query, ...props }: Network & { query: Log }) {
  const { result, error } = useRequest<Report>(query);
  if (error) return <p role="alert">No se pudo calcular la bitácora.</p>;
  if (!result) return <p role="status">Revisando los controles…</p>;
  let access: Map<string, Passage>;
  try {
    access = passages(props.plan, result);
  } catch {
    return (
      <p role="alert">Recorrido incompleto. No se clasificaron ramales.</p>
    );
  }
  return (
    <>
      <p>
        Bitácora privada · {query.revision}
        <br />
        Salida · {query.window.map(clockLabel).join(" a ")}
        <br />
        Los pasos se evalúan con tus datos. La apertura no demuestra que haya
        pasado agua.
      </p>
      <Browse {...props} rows={rowsFor(props, access)} query={query} />
    </>
  );
}

function download({ plan, names }: Network) {
  const edges = plan.edges.map((edge) => ({
    ...edge,
    fromName: names.get(edge.from),
    toName: names.get(edge.to),
  }));
  return (
    "data:application/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify({ ...plan, edges }, null, 2))
  );
}
function Sheet(props: Network) {
  const [query, set] = useState<Log>();
  const [error, fail] = useState(false);
  const [busy, wait] = useState(false);
  const { basin, plan, layer } = props;
  function discard() {
    layer.mark();
    set(undefined);
    fail(false);
  }
  async function load(file: File) {
    discard();
    wait(true);
    try {
      if (file.size > 1048576) throw Error("Large file");
      const route = pathQuery(basin.canals, basin.release, plan.start, false);
      set(timed(JSON.parse(await file.text()), plan, route));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <section aria-label="Evidencia por ramal" className="network">
      <p>
        {format(props.date)} · Santiago. La bitácora usa los ingresos aguas
        abajo del origen. Se descarta al cambiar de fecha o cerrar esta
        consulta.
      </p>
      {plan.edges.length > 0 && (
        <>
          <a download="ramales.json" href={download(props)}>
            Plantilla de los ramales
          </a>
          <small>
            Completa la revisión, la ventana de salida y los registros con sus
            fuentes. Minutos desde las 00:00. JSON hasta 1 MiB, solo en memoria.
          </small>
          <label>
            Cargar bitácora de ramales
            <input
              type="file"
              accept=".json"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void load(file);
              }}
            />
          </label>
        </>
      )}
      {error && (
        <p role="alert">
          Bitácora incompatible. Revisa la fecha, la versión y los registros.
        </p>
      )}
      {query ? (
        <>
          <button onClick={discard}>Descartar bitácora de ramales</button>
          <Evaluated query={query} {...props} />
        </>
      ) : (
        <Browse {...props} rows={rowsFor(props)} />
      )}
    </section>
  );
}
export function NetworkView(props: Props) {
  const [open, toggle] = useState(false);
  const { basin, reach, date, layer } = props;
  const route = pathQuery(basin.canals, basin.release, reach.id, false);
  let plan: Plan;
  if (!basin.canals.some((c) => layer.branch.trace[c.id])) return null;
  try {
    plan = downstreamTemplate(route, layer.branch.trace, date);
  } catch {
    return (
      <p>
        La red no admite una ruta única por ramal. Usa la explicación de
        recorridos.
      </p>
    );
  }
  return (
    <details
      onToggle={(e) => {
        toggle(e.currentTarget.open);
        if (!e.currentTarget.open) layer.mark();
      }}
    >
      <summary>Revisar ramales</summary>
      {open && (
        <Sheet
          key={date + reach.id}
          plan={plan}
          names={namesFor(basin)}
          {...props}
        />
      )}
    </details>
  );
}
