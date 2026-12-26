import { useState, type ReactNode } from "react";
import {
  surveyOn,
  closestSurvey,
  type Survey,
  display,
  evidence,
  order,
  stationCode,
  type Monitoring,
  type Station,
} from "./monitoring";
import { format } from "./session";
import { update25 } from "./incident";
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
  const { cessation } = evidence(record, items, reach.id, date);
  const day = surveyOn(record, date);
  const code = stationCode(record, reach.id);
  return (
    <section className="sample">
      <DailyEvidence day={day} code={code} />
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
function DailyEvidence({ day, code }: { day?: Survey; code?: string }) {
  if (!day || !code)
    return <p>Sin mediciones asignadas a este canal para la fecha elegida.</p>;
  const station = day.stations[code];
  if (station.dry) return <DryVisit visit={station.dry} />;
  return (
    <>
      <strong>
        {code} · {station.samples.map((s) => s.time).join(" y ")}
      </strong>
      <p>Asociación por nombre. Informe del {format(day.issued)}.</p>
    </>
  );
}

function DryVisit({ visit }: { visit: NonNullable<Station["dry"]> }) {
  return (
    <p>
      Canal seco a las {visit.time}. Sin muestra de agua.{" "}
      <a
        href={visit.source + "#page=" + visit.page}
        target="_blank"
        rel="noreferrer"
      >
        ACHIPIA · Minuta {visit.report}
      </a>
    </p>
  );
}

export function SurveyDate({
  record,
  day,
  change,
}: {
  record: Monitoring;
  day: Survey;
  change: (value: string) => void;
}) {
  return (
    <label>
      Fecha de muestreo
      <select value={day.date} onChange={(e) => change(e.target.value)}>
        {[record, ...record.followups].map((d) => (
          <option key={d.date} value={d.date}>
            {format(d.date)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SurveyClock({
  day,
  date,
}: {
  day: Pick<Survey, "issued" | "published">;
  date: string;
}) {
  return (
    <div className="clock">
      ACHIPIA · Fecha del informe {format(day.issued)}
      {day.published && <div>Archivo publicado el {format(day.published)}</div>}
      <p>
        {day.issued <= date ? "Incluida en el corte" : "Posterior al corte"}{" "}
        documental del {format(date)}. Consulta retrospectiva.
      </p>
    </div>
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
  date,
}: {
  station: Station;
  record: Monitoring;
  date: string;
}) {
  if (station.dry) return <DryVisit visit={station.dry} />;
  return (
    <>
      <table className="measurements">
        <caption>Agua · ANAM · {format(date)}</caption>
        <thead>
          <tr>
            <th>Parámetro</th>
            {station.samples.map((s) => (
              <th key={s.time}>
                <a
                  href={s.source + "#page=" + s.page}
                  rel="noreferrer"
                  target="_blank"
                >
                  {s.time}
                  <br />
                  <small>Minuta {s.report}</small>
                </a>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(record.units)
            .filter(([key]) => station.samples.some((s) => key in s.values))
            .map(([key, unit]) => (
              <tr key={key}>
                <th scope="row">
                  {labels[key]} <small>{unit}</small>
                </th>
                {station.samples.map((s) => (
                  <td key={s.time}>{display(s.values[key])}</td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {station.samples.map(
        (s) =>
          s.review && (
            <p key={s.time}>
              ACHIPIA pidió revisar la conductividad de las {s.time} porque
              difiere de las mediciones cercanas.{" "}
              <a
                href={s.source + "#page=" + s.review.page}
                target="_blank"
                rel="noreferrer"
              >
                Nota de la minuta {s.report}
              </a>
            </p>
          ),
      )}
    </>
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
function SurveyContext({
  record,
  day,
  date,
}: {
  record: Monitoring;
  day: Survey;
  date: string;
}) {
  return (
    <>
      {date >= "2026-12-24" && (
        <p>
          Salud autorizó la reapertura de Mallarauco el 24 dic. Falta la hora de
          operación.{" "}
          <a
            href="https://www.minsal.cl/minsal-prohibe-venta-de-lechugas-regadas-con-agua-del-rio-mapocho-como-medida-preventiva-y-autoriza-la-apertura-de-la-bocatoma-mallarauco/"
            target="_blank"
            rel="noreferrer"
          >
            Minsal
          </a>
        </p>
      )}
      {date >= "2026-12-25" && (
        <p>
          El 25 dic no se autorizaron otras reaperturas.{" "}
          <a href={update25.url} target="_blank" rel="noreferrer">
            {update25.name}
          </a>
        </p>
      )}
      {day.date === record.date && <Comparison record={record} />}
    </>
  );
}
export function MonitoringView({
  record,
  reach,
  date,
  visit,
  children,
}: Context & {
  visit: (id: string, day: string) => void;
  children: (day: string) => ReactNode;
}) {
  const [code, choose] = useState(stationCode(record, reach.id) ?? "BC7");
  const [selected, change] = useState(date);
  const day = closestSurvey(record, selected);
  const station = day.stations[code];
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
      <SurveyDate record={record} day={day} change={change} />
      <SurveyClock day={day} date={date} />
      <Results station={station} record={record} date={day.date} />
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
            el canal el {format(day.date)}. Los valores solo describen el punto
            de toma.
          </p>
          <button className="primary" onClick={() => visit(canal, day.date)}>
            Ver canal {station.name}
          </button>
        </>
      ) : (
        <p>
          Sin asignar. El inventario distingue Mallarauco y Asociación
          Mallarauco. Falta confirmar cuál corresponde al punto MAL.
        </p>
      )}
      <SurveyContext record={record} day={day} date={date} />
      <small>
        Sin clasificación por uso. Las mediciones no determinan la apertura de
        compuertas ni la exposición de predios.
      </small>
      {children(day.date)}
    </>
  );
}
