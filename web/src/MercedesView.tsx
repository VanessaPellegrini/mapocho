import { useState } from "react";
import { pathQuery, type Basin, type Point } from "./model";
import { useRequest, format } from "./session";
import { ciren, landmarks, resolution } from "./incident";
import { Logbook, type Report } from "./Paths";
import { km, Relief, riverLine } from "./JourneyMap";
import { display, type Monitoring } from "./monitoring";
import type { Terrain } from "./terrain";
import {
  blockedEntrance,
  extent,
  intakeRecord,
  mercedesRoot,
  routes,
  type BranchRoute,
} from "./mercedes";
import "./mercedes.css";

const cnr =
  "https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/2";
const intake = landmarks.find((mark) => mark.intake === 191)?.point;
const dates = ["04", "19", "20", "21"];
const places: [string, number, number][] = [
  ["Curacaví", 399.9, 329.5],
  ["María Pinto", 405.5, 392.5],
  ["Maipú", 574.4, 385.7],
];

function Evidence({ data, day }: { data: Monitoring; day: string }) {
  const record = intakeRecord(day);
  if (record)
    return (
      <p>
        Cobre · <b>{record.copper} mg/L</b> en la bocatoma.{" "}
        <a
          href={data.source + "#page=" + record.page}
          target="_blank"
          rel="noreferrer"
        >
          ACHIPIA · pág. 8 ↗
        </a>
      </p>
    );
  if (day === data.cessation.date)
    return (
      <p>
        <a href={data.source + "#page=15"} target="_blank" rel="noreferrer">
          Muestra de las 17:00 · ACHIPIA, pág. 15 ↗
        </a>
        Hora de cierre desconocida. No se puede establecer si el pulso del 19
        alcanzó a entrar al canal.
      </p>
    );
  if (day !== data.date)
    return (
      <p>
        Sin medición puntual incorporada para esta fecha. No se interpolan
        valores.
      </p>
    );
  return (
    <>
      {data.stations.BC7.samples.map((s) => (
        <p key={s.time}>
          <b>{s.time}</b> · Manganeso {display(s.values.Mn)} mg/L · Cobre{" "}
          {display(s.values.Cu)} mg/L{" "}
          <a
            href={data.source + "#page=" + s.page}
            target="_blank"
            rel="noreferrer"
          >
            ACHIPIA · pág. {s.page} ↗
          </a>
        </p>
      ))}
    </>
  );
}

function Sources({ data }: { data: Monitoring }) {
  return (
    <>
      <strong>Cierre informado · 19 dic 2026</strong>
      <p>
        La orden rige desde la notificación. Falta la bitácora de cierre y
        reapertura de Las Mercedes.
      </p>
      <a href={resolution.url} target="_blank" rel="noreferrer">
        Orden DGA ↗
      </a>
      <a href={data.cessation.source} target="_blank" rel="noreferrer">
        El Labrador · 21 dic ↗
      </a>
      <h3>¿Qué se regó?</h3>
      <p>
        Mauricio Fabry, del Gobierno de Santiago, mencionó hortalizas, papas,
        zanahorias y betarragas en Las Mercedes. El reporte no identifica
        predios ni confirma contaminación en alimentos.
      </p>
      <a
        href="https://redaccion.cl/municipios-alerta-sanitaria-contaminacion-mapocho/"
        target="_blank"
        rel="noreferrer"
      >
        Declaración en Redacción ↗
      </a>
      <a
        href="https://www.gobiernosantiago.cl/2026/12/17/gobierno-de-santiago-y-municipios-plantean-decretar-alerta-sanitaria-por-contaminacion-del-rio-mapocho/"
        target="_blank"
        rel="noreferrer"
      >
        Gobierno de Santiago ↗
      </a>
      <h3>Referencias del mapa</h3>
      <p>
        Las localidades sirven de orientación. Se muestran canales completos
        según los orígenes declarados por la CNR. Se conservan los cortes del
        trazado.
      </p>
      <a href={cnr} target="_blank" rel="noreferrer">
        Canales CNR ↗
      </a>
      <a href={ciren.url} target="_blank" rel="noreferrer">
        Bocatoma CIREN 191 ↗
      </a>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap ↗
      </a>
      <a
        href="https://registry.opendata.aws/terrain-tiles/"
        target="_blank"
        rel="noreferrer"
      >
        Terrain Tiles ↗
      </a>
    </>
  );
}

type Network = { terrain: Terrain; start: Point; rows: BranchRoute[] };
type Selection = Network & {
  active: BranchRoute;
  choose: (id: string) => void;
  entry: boolean;
  blocked?: number;
};

function CanalMap({
  terrain,
  start,
  rows,
  active,
  choose,
  entry,
  blocked,
}: Selection) {
  const { basin } = terrain;
  const edge = extent(active.canal, start, basin.step);
  const path = active.step.path;
  const overview = active.canal.id === mercedesRoot && blocked === undefined;
  const possible = path.slice(
    0,
    blocked === undefined ? path.length : blocked + 1,
  );
  return (
    <>
      <div className="mercedesMap">
        <svg
          viewBox="310 305 290 134"
          role="group"
          aria-label="Red de Las Mercedes, desde el Mapocho hacia el oeste"
        >
          <Relief terrain={terrain} />
          {basin.rivers.flatMap((r) =>
            r.lines.map((line, i) => (
              <polyline
                key={r.id + i}
                points={riverLine(line)}
                fill="none"
                stroke="#6599b6"
                strokeWidth="1.2"
              />
            )),
          )}
          {rows.map(({ canal }) => (
            <g
              key={canal.id}
              data-canal={canal.id}
              data-route={entry && possible.includes(canal.id)}
              data-possible={entry && overview}
              onClick={() => choose(canal.id)}
            >
              <title>{canal.name}</title>
              {canal.lines.map((line, i) => (
                <polyline key={i} points={riverLine(line)} />
              ))}
            </g>
          ))}
          {places.map(([name, x, y]) => (
            <g transform={`translate(${x} ${y})`} key={name}>
              <circle r="1.3" fill="#193e51" />
              <text y={name === "Curacaví" ? -4 : 8}>{name}</text>
            </g>
          ))}
          <text x="560" y="341" className="riverLabel">
            Mapocho
          </text>
          <g transform={`translate(${start.join(" ")})`}>
            <rect
              x="-2.6"
              y="-2.6"
              width="5.2"
              height="5.2"
              fill="#7334a7"
              stroke="white"
              strokeWidth="0.9"
            />
            <text y="-6">Bocatoma</text>
          </g>
          {edge && (
            <circle
              cx={edge.point[0]}
              cy={edge.point[1]}
              r="3"
              stroke="#193e51"
              strokeWidth="1.1"
              fill="white"
              pointerEvents="none"
            />
          )}
          <path
            d="M555 425v2h25v-2"
            stroke="#193e51"
            strokeWidth=".7"
            fill="none"
          />
          <text x="567.5" y="423">
            5 km
          </text>
        </svg>
        <div className="mercedesKey">
          <span>{entry ? "Conexión posible" : "Red sin nueva entrada"}</span>
          <span>Bocatoma</span>
          <span>Punto más distante</span>
        </div>
      </div>
      <div aria-live="polite" className="mercedesDetail">
        <strong>
          {path
            .map(
              (id) => basin.canals.find((c) => c.id === id)?.name ?? "Mapocho",
            )
            .join(" → ")}
        </strong>
        {edge && (
          <p>
            <b>{km(edge.meters)}</b> en línea recta desde la bocatoma hasta el
            punto más distante del canal seleccionado. El alcance real del agua
            es desconocido.
          </p>
        )}
      </div>
    </>
  );
}

function Trace({ terrain, rows, start }: Network) {
  const { basin } = terrain;
  const [day, change] = useState("2026-12-04");
  const [report, setReport] = useState<Report>();
  const blocked = report && blockedEntrance(report);
  const [entry, setEntry] = useState(true);
  const [id, choose] = useState(mercedesRoot);
  const active = rows.find((r) => r.canal.id === id)!;
  const names = new Map(rows.map((r) => [r.canal.id, r.canal.name]));
  names.set("mapocho", "Mapocho");
  const direct = rows.filter((r) => r.step.path.length === 3).length;
  return (
    <div className="incident mercedes">
      <div className="journeyStage">
        <strong className="journeyWarning">
          Escenario sin validar · Se desconoce si el agua llegó a los ramales.
        </strong>
        <div className="journeyTabs">
          <button aria-pressed={entry} onClick={() => setEntry(true)}>
            Si entró agua
          </button>
          <button aria-pressed={!entry} onClick={() => setEntry(false)}>
            Sin nueva entrada
          </button>
        </div>
        <CanalMap
          {...{ terrain, start, rows, active, choose, entry, blocked }}
        />
        {blocked !== undefined && (
          <strong className="journeyWarning" role="status">
            Paso cerrado en la bitácora local ·{" "}
            {names.get(active.step.path[blocked + 1])}. La ventana consultada
            queda bloqueada desde ese control.
          </strong>
        )}
        <label>
          Canal o ramal
          <select
            aria-label="Canal o ramal"
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            {rows.map((r) => (
              <option key={r.canal.id} value={r.canal.id}>
                {r.canal.name}
              </option>
            ))}
          </select>
        </label>
        <small>
          {entry
            ? `Las Mercedes tiene ${direct} ramales directos y ${rows.length - direct - 1} secundarios. Se supone paso libre para explorar la red. Selecciona un ramal para ver su ruta.`
            : "El cierre impediría nuevas captaciones. El agua que ya había ingresado podría seguir circulando."}
        </small>
      </div>
      <section className="journeyPanel">
        <div className="journeyScroll">
          <h3>Las Mercedes · BC7</h3>
          <p>
            Consulta el registro en la bocatoma. La fecha no determina la
            operación de las compuertas.
          </p>
          <div className="journeyTabs">
            {dates.map((d) => (
              <button
                key={d}
                aria-pressed={day.endsWith("-" + d)}
                onClick={() => change("2026-12-" + d)}
              >
                {d === "04" ? "4" : d} dic
              </button>
            ))}
          </div>
          <div className="journeyEvidence">
            <label>
              Fecha de referencia
              <input
                type="date"
                min="2026-11-25"
                max="2026-12-23"
                value={day}
                onChange={(e) => {
                  if (e.target.validity.valid && e.target.value)
                    change(e.target.value);
                }}
              />
            </label>
            <Evidence data={basin.monitoring} day={day} />
            <small>
              Informe del {format(basin.monitoring.issued)}. BC7 se asocia por
              nombre. El símbolo indica la obra, no la ubicación exacta del
              muestreo.
            </small>
          </div>
          <Sources data={basin.monitoring} />
          <Logbook
            key={day + id}
            date={day}
            query={pathQuery(basin.canals, basin.release, "mapocho", false)}
            steps={[active.step]}
            names={names}
            onReport={setReport}
          />
        </div>
      </section>
    </div>
  );
}

function compatible(basin: Basin) {
  return (
    basin.release === "5bc9ff26aa61f198" &&
    basin.monitoring.stations.BC7?.canal === mercedesRoot &&
    basin.monitoring.cessation.canal === mercedesRoot
  );
}
export function MercedesView({ terrain }: { terrain: Terrain }) {
  const { basin } = terrain;
  const query = pathQuery(basin.canals, basin.release, "mapocho", false);
  const { result, error } = useRequest<Report>(query);
  if (error || !intake || !compatible(basin))
    return (
      <p role="alert">No se pudo verificar la referencia de Las Mercedes.</p>
    );
  if (!result) return <p role="status">Consultando ramales…</p>;
  const rows = routes(basin.canals, result);
  return rows ? (
    <Trace terrain={terrain} rows={rows} start={intake} />
  ) : (
    <p role="alert">La red está incompleta. No se puede delimitar la ruta.</p>
  );
}
