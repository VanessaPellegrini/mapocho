import { useState, type ReactNode } from "react";
import {
  byDocument,
  display,
  evidence,
  order,
  stationCode,
  type Monitoring,
  type Station,
} from "./monitoring";
import { format } from "./session";
import type { Reach } from "./model";

type Context = { record: Monitoring; date: string; reach: Reach };
type Props = Context & { items: Reach[]; openMonitor: () => void };

function ReportedStop({
  event,
  direct,
}: {
  event: Monitoring["cessation"];
  direct: boolean;
}) {
  return (
    <div className="stop">
      <strong>
        {direct ? "Cese de captación informado" : "Antecedente aguas arriba"}
      </strong>
      <p>
        Según la prensa, Las Mercedes dejó de captar del Mapocho el{" "}
        {format(event.date)}. Faltan la hora y el registro de reapertura. La
        operación de este tramo sigue sin verificar.
      </p>
      <a href={event.source} target="_blank" rel="noreferrer">
        El Labrador · 21 dic
      </a>
    </div>
  );
}
export function CanalEvidence({
  record,
  date,
  reach,
  items,
  openMonitor,
}: Props) {
  const { code, cessation } = evidence(record, items, reach.id, date);
  return (
    <section className="sample">
      {code ? (
        <>
          <strong>
            {code} ·{" "}
            {record.stations[code].samples.map((s) => s.time).join(" y ")}
          </strong>
          <p>
            Dos muestras del 21 dic asociadas por nombre. La minuta es del 22
            dic.
          </p>
        </>
      ) : (
        <p>Sin mediciones asignadas a este canal para la fecha elegida.</p>
      )}
      <button className="compare" onClick={openMonitor}>
        Comparar muestras de canales
      </button>
      {date >= "2026-12-19" &&
        ["sf", "mapocho", "bajo"].includes(reach.supply ?? "") && (
          <p>
            <a href={order} target="_blank" rel="noreferrer">
              Orden preventiva de la DGA · 19 dic
            </a>
            <br />
            San Francisco y sistemas que reciben sus aguas. La orden por sí sola
            no acredita el cierre.
          </p>
        )}
      {cessation && (
        <ReportedStop event={cessation} direct={cessation.canal === reach.id} />
      )}
    </section>
  );
}
export const labels: Record<string, string> = {
  Mn: "Manganeso",
  Cu: "Cobre",
  Cd: "Cadmio",
  Zn: "Zinc",
  Al: "Aluminio",
  Fe: "Hierro",
  SO4: "Sulfato",
  CE: "Conductividad",
  pH: "pH",
};
export function Results({
  station,
  record,
}: {
  station: Station;
  record: Monitoring;
}) {
  return (
    <table className="measurements">
      <caption>Agua · ANAM · {format(record.date)}</caption>
      <thead>
        <tr>
          <th>Parámetro</th>
          {station.samples.map((s) => (
            <th key={s.page}>
              <a
                href={record.source + "#page=" + s.page}
                rel="noreferrer"
                target="_blank"
              >
                {s.time}
              </a>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Object.entries(record.units).map(([key, unit]) => (
          <tr key={key}>
            <th scope="row">
              {labels[key]} <small>{unit}</small>
            </th>
            {station.samples.map((s) => (
              <td key={s.page}>{display(s.values[key])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Comparison({ record }: { record: Monitoring }) {
  const { MAL, LAG } = record.stations;
  return (
    <details className="residuals">
      <summary>Contrastar el modelo de ACHIPIA</summary>
      <p>
        El modelo asignó la misma mediana a dos puntos. El cobre medido en Lo
        Aguirre a las {LAG.samples[0].time} fue{" "}
        {display(LAG.samples[0].values.Cu)} mg/L. En Mallarauco a las{" "}
        {MAL.samples[0].time} fue {display(MAL.samples[0].values.Cu)} mg/L. Las
        tomas fueron a distintas horas.
      </p>
      <table className="measurements">
        <caption>Mañana · Medición menos mediana en mg/L</caption>
        <thead>
          <tr>
            <th>Metal</th>
            <th>Mediana</th>
            <th>MAL</th>
            <th>LAG</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(record.comparison).map(([metal, row]) => (
            <tr key={metal}>
              <th scope="row">{metal}</th>
              <td>{display(row.p50)}</td>
              <td>{display(row.MAL)}</td>
              <td>{display(row.LAG)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        El signo negativo indica que la medición quedó por debajo de la mediana.
        Esta revisión del modelo externo no calibra el simulador de Mapocho.
      </p>
      <a href={record.source + "#page=37"} target="_blank" rel="noreferrer">
        Ver el nodo compartido · pág. 37
      </a>
    </details>
  );
}
export function MonitoringView({
  record,
  reach,
  date,
  visit,
  children,
}: Context & { visit: (id: string) => void; children: ReactNode }) {
  const [code, choose] = useState(stationCode(record, reach.id) ?? "BC7");
  const station = record.stations[code];
  const canal = station.canal;
  return (
    <>
      <label>
        Punto de muestreo
        <select value={code} onChange={(e) => choose(e.target.value)}>
          {Object.entries(record.stations).map(([key, site]) => (
            <option key={key} value={key}>
              {site.name} · {key}
            </option>
          ))}
        </select>
      </label>
      <div className="clock">
        <a href={record.source + "#page=9"} target="_blank" rel="noreferrer">
          ACHIPIA · Minuta 12 · {format(record.issued)}
        </a>
        <p>
          {byDocument(record, date).samples
            ? "Incluida en el corte"
            : "Posterior al corte"}{" "}
          del {format(date)}. Consulta retrospectiva por fecha de muestra.
        </p>
      </div>
      <Results station={station} record={record} />
      {code === "MAL" && (
        <small>
          «&lt;» indica un valor inferior al informado como límite. Se conserva
          la cota publicada.
        </small>
      )}
      {canal ? (
        <>
          <p>
            Asociación por nombre, sin coordenadas de muestreo. El mapa mostrará
            el canal el 21 dic. Los valores solo describen el punto de toma.
          </p>
          <button className="primary" onClick={() => visit(canal)}>
            Ver canal {station.name}
          </button>
        </>
      ) : (
        <p>
          Sin asignar. El inventario distingue Mallarauco y Asociación
          Mallarauco. Falta confirmar cuál corresponde al punto MAL.
        </p>
      )}
      <Comparison record={record} />
      <small>
        Sin clasificación por uso. Las mediciones no determinan la apertura de
        compuertas ni la exposición de predios.
      </small>
      {children}
    </>
  );
}
