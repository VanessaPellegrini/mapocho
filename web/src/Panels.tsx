import { bulletins } from "./incident";
import { Supply, waterSource } from "./Supply";
import { Baseline } from "./Baseline";
import { Routing } from "./Routing";
import { CanalEvidence } from "./MonitoringView";
import { selection, type Monitoring } from "./monitoring";
import { Inspection, type InspectionProps } from "./Inspection";
import { Quality, DocumentHistory } from "./Quality";
import { Paths, WindowLab } from "./Paths";
import {
  EvidenceMode,
  SyntheticNotice,
  PassageRecords,
  GateRecords,
  WaterRecords,
} from "./Records";
import { Branch } from "./Branch";
import { Experiment } from "./Experiment";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  ArrowUpRight,
  ChevronRight,
  Download,
  Search,
  ArrowUp,
  ArrowDown,
  Link2,
  Play,
  Pause,
} from "lucide-react";
import {
  fieldReport,
  findStreets,
  type Streets,
  type Point,
  readings,
  difference,
  measurement,
  normalize,
  permitted,
  type Basin,
  type Reach,
  type Trace,
  type State,
  type Scenario,
} from "./model";
import { dates, format, useRequest } from "./session";
type PickReach = (id: string) => void;
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="sheetTitle">
          <h2>{title}</h2>
          <button aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function ReachList({ items, pick }: { items: Reach[]; pick: PickReach }) {
  const ambiguous = new Set(
    items
      .filter((r, i) => items.findIndex((v) => v.name === r.name) !== i)
      .map((r) => r.name),
  );
  return (
    <div className="list">
      {items.map((r) => (
        <button key={r.id} onClick={() => pick(r.id)}>
          <span>
            {r.name}
            {r.source && ambiguous.has(r.name) && " · " + waterSource(r.source)}
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}
export function Finder({
  items,
  unresolved,
  pick,
  streets,
  locate,
}: {
  items: Reach[];
  unresolved: Reach[];
  pick: PickReach;
  streets: Streets;
  locate: (p: Point, name: string) => void;
}) {
  const [text, setText] = useState("");
  const roads = findStreets(streets, text);
  const list = items.filter(
    (r) =>
      normalize(r.name).includes(normalize(text.trim())) ||
      r.id.includes(text.trim()),
  );
  return (
    <>
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder="Río, canal o calle cercana"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
      </label>
      <p>{list.length} tramos en el inventario local</p>
      {unresolved
        .filter(
          (r) =>
            normalize(r.name).includes(normalize(text.trim())) ||
            r.id.includes(text.trim()),
        )
        .map((r) => (
          <p key={r.id}>
            {r.name} · sin conexión verificada. Origen declarado «{r.origin}»
            sin coincidencia única. Fuera del cálculo.
          </p>
        ))}
      <ReachList items={list} pick={pick} />
      {roads.length > 0 && (
        <>
          <h3>Calles cercanas a la red</h3>
          <p>
            Referencia por nombre. Puede haber calles homónimas. La cercanía no
            demuestra una conexión de agua.
          </p>
          <div className="list">
            {roads.map(([name, point]) => (
              <button
                aria-label={"Calle " + name}
                key={name}
                onClick={() => locate(point, name)}
              >
                {name}
                <ChevronRight />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
function OfficialUpdates({ date }: { date: string }) {
  const rows = bulletins(date);
  if (!rows.length) return null;
  return (
    <section className="sample">
      <strong>Los Bronces · Informes oficiales</strong>
      {rows.map((row) => (
        <p key={row.issued}>
          {row.summary}{" "}
          <a href={row.url} target="_blank" rel="noreferrer">
            {row.name}
          </a>
        </p>
      ))}
    </section>
  );
}
function LowerMaipo({ date }: { date: string }) {
  if (date < "2026-12-25") return null;
  return (
    <section className="sample">
      <strong>Maipo inferior · Reportes de prensa del 25 dic</strong>
      <p>
        En tres puntos del río se comunicaron valores de manganeso entre 0,509 y
        1,080 mg/L para el 20 dic. La DGA advirtió diferencias entre
        laboratorios para el cobre. Una sola jornada no permite atribuir el
        origen de los metales.
      </p>
      <p>
        Faltan los informes originales para ubicar las muestras.{" "}
        <a
          href="https://www.meganoticias.cl/nacional/539459-informe-pucv-agua-riego-rio-maipo-manganeso-cobre-aluminio-hierro-valparaiso-25-12-2026.html"
          target="_blank"
          rel="noreferrer"
        >
          Resumen PUCV y UPLA
        </a>
        {" · "}
        <a
          href="https://www.t13.cl/noticia/nacional/dga-responde-estudios-por-contaminacion-del-rio-maipo-advierte-diferencias-hast-25-12-2026"
          target="_blank"
          rel="noreferrer"
        >
          Respuesta de la DGA en T13
        </a>
      </p>
    </section>
  );
}
export function Reports({ basin, date }: { basin: Basin; date: string }) {
  const visible = basin.reports.filter((r) => permitted(r, date)).reverse();
  return (
    <>
      <p>
        Informes de incidencia ambiental de la DGA emitidos hasta el{" "}
        {format(date)}. La fecha indica cuándo se emitió el informe. Consulta el
        documento para identificar el lugar y la hora de cada muestra.
      </p>
      <OfficialUpdates date={date} />
      <LowerMaipo date={date} />
      <DocumentHistory date={date} />
      {!visible.length && (
        <p>No hay informes de incidencia en esta selección.</p>
      )}
      <div className="list">
        {visible.map((r) => (
          <a key={r.number} target="_blank" rel="noreferrer" href={r.url}>
            <b>Informe {r.number}</b>
            <span>{format(r.issued)}</span>
            <ArrowUpRight />
          </a>
        ))}
      </div>
      <a
        className="external"
        href="https://sniaqa.mop.gob.cl/informes-laboratorio-ambiental/"
        target="_blank"
        rel="noreferrer"
      >
        Catálogo del laboratorio <ArrowUpRight />
      </a>
    </>
  );
}
interface LabData {
  gate: State;
  mass: number[];
}
const gateLabel = {
  open: "Abierta",
  closed: "Cerrada",
  unknown: "Sin confirmar",
};
export function Lab({ basin, reach }: { basin: Basin; reach: Reach }) {
  const [tab, show] = useState("Ventana de paso");
  const panels = new Map([
    [
      "Ventana de paso",
      <EvidenceMode records={<PassageRecords />}>
        <WindowLab />
      </EvidenceMode>,
    ],
    [
      "Compuerta y transporte",
      <EvidenceMode records={<GateRecords />}>
        <Gate />
      </EvidenceMode>,
    ],
    [
      "Calidad por uso",
      <EvidenceMode records={<WaterRecords record={basin.monitoring} />}>
        <Quality />
      </EvidenceMode>,
    ],
    [
      "Ramal de prueba",
      <>
        <strong className="warning">
          Cierre hipotético · Red de la{" "}
          <a
            href="https://ide.minagri.gob.cl/descarga-de-capas-shp/aguas-continentales/"
            target="_blank"
            rel="noreferrer"
          >
            CNR ↗
          </a>
        </strong>
        <Branch basin={basin} reach={reach} />
      </>,
    ],
    [
      "Balance de masa",
      <>
        <SyntheticNotice />
        <Experiment />
      </>,
    ],
    [
      "Mezcla y desvíos",
      <>
        <SyntheticNotice />
        <Routing reach={reach} basin={basin} />
      </>,
    ],
  ]);
  return (
    <>
      <div className="directions labTabs">
        {Array.from(panels.keys(), (label) => (
          <button
            key={label}
            aria-pressed={tab === label}
            onClick={() => show(label)}
          >
            {label}
          </button>
        ))}
      </div>
      <Fragment key={tab}>{panels.get(tab)}</Fragment>
    </>
  );
}
function Gate() {
  const [minute, change] = useState(615),
    [scenario, choose] = useState<Scenario>("closure");
  const [steps, step] = useState(8),
    [courant, velocity] = useState(0.5);
  const task = { kind: "lab", minute, scenario, steps, courant };
  const { result, error } = useRequest<LabData>(task);
  return (
    <>
      <p>
        Dos ejercicios independientes para explorar el modelo. Ninguno estima la
        contaminación en el territorio.
      </p>
      <h3>Paso por una compuerta</h3>
      <select
        aria-label="Estado de prueba"
        value={scenario}
        onChange={(e) => choose(e.target.value as Scenario)}
      >
        <option value="closure">Cierre observado a las 10:00</option>
        <option value="open">Abierta de 08:00 a 12:00</option>
        <option value="unknown">Solo orden de cierre</option>
      </select>
      <label>
        Llegada · {String(Math.floor(minute / 60)).padStart(2, "0")}:
        {String(minute % 60).padStart(2, "0")}{" "}
        <b>{result && gateLabel[result.gate]}</b>
        <input
          aria-label="Minuto de llegada"
          type="range"
          min={480}
          max={719}
          value={minute}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <p>
        Un cierre impide nuevos ingresos. El agua que pasó antes puede seguir en
        el canal.
      </p>
      <h3>Transporte de una unidad de masa</h3>
      <div className="bars">
        {result?.mass.map((m, i) => (
          <span
            key={i}
            title={m.toFixed(5)}
            style={{ height: Math.max(m * 100, 1) + "%" }}
          />
        ))}
      </div>
      <small>
        12 celdas de igual tamaño · La última barra acumula la salida
      </small>
      <label>
        Pasos de tiempo · {steps}
        <input
          type="range"
          min={0}
          max={60}
          value={steps}
          onChange={(e) => step(+e.target.value)}
        />
      </label>
      <label>
        Fracción que avanza por paso · {courant}
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={courant}
          onChange={(e) => velocity(+e.target.value)}
        />
      </label>
      {result && (
        <div className="line">
          <span>
            Masa total {result.mass.reduce((a, b) => a + b, 0).toFixed(4)}
          </span>
          <Export data={{ task, result }} />
        </div>
      )}
      {error && <p role="alert">No se pudo calcular el escenario.</p>}
    </>
  );
}
export function Export({ data }: { data: object }) {
  return (
    <a
      download="mapocho.json"
      className="external"
      href={
        "data:application/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(data, null, 2))
      }
    >
      <Download /> Exportar JSON
    </a>
  );
}
export function Sharing({ url }: { url: string }) {
  const [message, set] = useState("");
  return (
    <>
      <p>
        El enlace incluye la posición de la cámara, el tramo, el modo, la
        dirección, la fecha, las capas y la versión de los datos. Revisa el
        encuadre antes de copiarlo. Puede revelar la ubicación aunque se omitan
        las búsquedas, el área elegida y los registros locales.
      </p>
      <input
        className="url"
        readOnly
        onFocus={(e) => e.target.select()}
        value={url}
        aria-label="Enlace a esta vista"
      />
      <button
        className="primary"
        onClick={() =>
          navigator.clipboard
            .writeText(url)
            .then(() => set("Copiado"))
            .catch(() => set("Selecciona y copia el enlace."))
        }
      >
        <Link2 />
        {message || "Copiar enlace"}
      </button>
    </>
  );
}
function Observation(props: {
  reach: Reach;
  date: string;
  record: Monitoring;
  items: Reach[];
  openMonitor: () => void;
}) {
  const { reach, date } = props;
  if (reach.parent !== undefined) return <CanalEvidence {...props} />;
  const m = measurement(reach.id, date);
  if (!m)
    return (
      <>
        <p className="empty">
          Sin mediciones incorporadas para este tramo y fecha. La calidad del
          agua queda sin determinar.
        </p>
        {reach.id === "bajo" && <LowerMaipo date={date} />}
      </>
    );
  return (
    <section className="sample">
      <div className="line">
        <span>
          {m.parameter} {m.fraction === "disuelto" ? "disuelto" : ""}
        </span>
        <b>
          {m.value.toLocaleString("es-CL")} {m.unit}
        </b>
      </div>
      <p>
        {m.site} · {m.time}
      </p>
      <a href={m.url} target="_blank" rel="noreferrer">
        {m.author} · {format(m.issued)} <ArrowUpRight />
      </a>
      <small>
        Medición puntual de agua de río. Método sin documentar en esta ficha.
        Sin clasificación por uso.
      </small>
    </section>
  );
}
function History({
  date,
  setDate,
}: {
  date: string;
  setDate: (date: string) => void;
}) {
  const [compare, choose] = useState(readings[0].date);
  const delta = difference(
    measurement("mapocho", date),
    measurement("mapocho", compare),
  );
  return (
    <section className="history">
      <OfficialUpdates date={date} />
      <h3>San Enrique · Manganeso</h3>
      <p>
        Elige una observación para ver su fuente. Las fechas corresponden a las
        muestras.
      </p>
      {readings.map((m) => (
        <button
          key={m.date}
          aria-pressed={date === m.date}
          onClick={() => setDate(m.date)}
        >
          <span>{format(m.date)}</span>
          <b>{m.value.toLocaleString("es-CL")} mg/L</b>
        </button>
      ))}
      <label>
        Comparar con
        <select value={compare} onChange={(e) => choose(e.target.value)}>
          {readings.map((m) => (
            <option key={m.date} value={m.date}>
              {format(m.date)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {delta === null
          ? "Sin muestras comparables. Revisa la fecha y la fracción analizada."
          : "Diferencia de manganeso disuelto: " +
            delta.toLocaleString("es-CL", { signDisplay: "always" }) +
            " mg/L"}
      </p>
    </section>
  );
}
export function Detail({
  openIrrigation,
  record,
  openMonitor,
  inspection,
  locate,
  reach,
  date,
  items,
  trace,
  up,
  setUp,
  pick,
  scientific,
  release,
  setDate,
}: InspectionProps & {
  openIrrigation: () => void;
  record: Monitoring;
  openMonitor: () => void;
  setDate: (date: string) => void;
  reach: Reach;
  date: string;
  items: Reach[];
  trace: Trace;
  up: boolean;
  setUp: (v: boolean) => void;
  pick: PickReach;
  scientific: boolean;
  release: string;
}) {
  const matches = items.filter((r) => r.id !== reach.id && trace[r.id]);
  const canal = reach.parent !== undefined;
  return (
    <>
      <h1>{reach.name}</h1>
      <p>{canal ? "Canal de riego · CNR" : "Cauce natural · OpenStreetMap"}</p>
      <Supply canal={reach} />
      <div className="directions">
        <button aria-pressed={!up} onClick={() => setUp(false)}>
          <ArrowDown />
          Aguas abajo
        </button>
        <button aria-pressed={up} onClick={() => setUp(true)}>
          <ArrowUp />
          Aguas arriba
        </button>
      </div>
      {["sf", "dolores"].includes(reach.id) ? (
        <Inspection
          inspection={inspection}
          locate={locate}
          date={date}
          setDate={setDate}
        />
      ) : (
        <Observation
          reach={reach}
          date={date}
          record={record}
          items={items}
          openMonitor={openMonitor}
        />
      )}
      {reach.id === "mapocho" && <History date={date} setDate={setDate} />}
      <div className="line">
        <h3>Tramos conectados</h3>
        <strong>{matches.length}</strong>
      </div>
      <p className="tip">
        Los trazos indican rutas posibles. El flujo por los canales y la
        exposición de los predios quedan sin confirmar.
      </p>
      {scientific && (
        <details open>
          <summary>Ficha técnica</summary>
          <p>
            ID {reach.id}
            <br />
            UTM 19S · EPSG:32719
            <br />
            Versión {release}
          </p>
          <Baseline
            key={release + reach.id}
            release={release}
            reach={reach.id}
            date={date}
          />
          <Export
            data={{
              release,
              date,
              reach: reach.id,
              upstream: up,
              trace,
              observation: measurement(reach.id, date),
              canalEvidence: selection(record, items, reach.id, date),
              regionalInspection: fieldReport(inspection, reach.id, date),
              scope: "structural connectivity only",
            }}
          />
        </details>
      )}
      <button className="compare" onClick={openIrrigation}>
        Ver riego aguas abajo
      </button>
      <Paths
        matches={matches}
        reach={reach}
        items={items}
        up={up}
        date={date}
        release={release}
      />
      <ReachList items={matches} pick={pick} />
      {!matches.length && <p>Fin de la cobertura en esta dirección.</p>}
    </>
  );
}
export function Timeline({
  play,
  playing,
  note,
  date,
  setDate,
}: {
  date: string;
  setDate: (date: string) => void;
  play: boolean;
  playing: (value: boolean) => void;
  note?: string;
}) {
  const index = dates.indexOf(date);
  useEffect(() => {
    if (!play) return;
    const id = setTimeout(
      () => {
        if (index === dates.length - 1) playing(false);
        else setDate(dates[index + 1]);
      },
      note ? 2100 : 850,
    );
    return () => clearTimeout(id);
  }, [play, index, setDate, note]);
  return (
    <div className="timeline">
      <button
        aria-label={play ? "Pausar" : "Reproducir"}
        onClick={() => {
          if (!play && index === dates.length - 1) setDate(dates[0]);
          playing(!play);
        }}
      >
        {play ? <Pause /> : <Play />}
      </button>
      <time dateTime={date}>{format(date)}</time>
      <div className="track">
        <input
          aria-label="Fecha de consulta"
          type="range"
          min="0"
          max={dates.length - 1}
          value={index}
          onChange={(e) => {
            playing(false);
            setDate(dates[+e.target.value]);
          }}
        />
        <div>
          <span>23 nov</span>
          <span>1 dic</span>
          <span>8 dic</span>
          <span>16 dic</span>
          <span>25 dic</span>
        </div>
      </div>
    </div>
  );
}
