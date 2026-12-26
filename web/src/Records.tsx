import { useState, type ReactNode } from "react";
import { ArrowUpRight, Download, FlaskConical } from "lucide-react";
import {
  caseFile,
  clock,
  firstDayClosure,
  operations,
  radiusMinutes,
  resolution,
  stopsNear,
} from "./incident";
import { Results, SurveyDate } from "./MonitoringView";
import { surveyOn, type Monitoring } from "./monitoring";
import "./records.css";

const { discharge, detection, samples, stops } = caseFile;

function Source({ source }: { source: { name: string; url: string } }) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.name} <ArrowUpRight size={13} />
    </a>
  );
}

export function SyntheticNotice() {
  return (
    <strong className="warning">
      <FlaskConical /> Experimental · Datos sintéticos
    </strong>
  );
}

export function EvidenceMode({
  records,
  children,
}: {
  records: ReactNode;
  children: ReactNode;
}) {
  const [example, setExample] = useState(false);
  return (
    <>
      <div className="labMode" role="group" aria-label="Origen de los datos">
        <button aria-pressed={!example} onClick={() => setExample(false)}>
          Registros reales
        </button>
        <button aria-pressed={example} onClick={() => setExample(true)}>
          Ejemplo sintético
        </button>
      </div>
      {example ? (
        <>
          <SyntheticNotice />
          {children}
        </>
      ) : (
        records
      )}
    </>
  );
}

function StopList({ select }: { select?: (offset: number) => void }) {
  return (
    <section className="labRecords">
      <div className="labTitle">
        <h3>Ceses de captación</h3>
        <Source source={stops[0].source} />
      </div>
      <p>
        25 nov 2026 · Hora de Santiago. Aguas Andinas informó los siguientes
        ceses a la SMA.
      </p>
      {stops.map(({ name, time }) => (
        <div className="labRow" key={name}>
          <span>
            {name === "El Bollo"
              ? "Canal El Bollo en San Enrique"
              : "Planta " + name}
          </span>
          {select ? (
            <button
              aria-label={"Consultar " + name + " a las " + time}
              onClick={() => select(firstDayClosure(time))}
            >
              {time}
            </button>
          ) : (
            <b>{time}</b>
          )}
        </div>
      ))}
      <small>
        Un cese registrado no indica cuándo se reabrió la captación.
      </small>
    </section>
  );
}

export function GateRecords() {
  const mercedes = operations.find((op) => op.intake === 191);
  return (
    <>
      <StopList />
      <section className="labRecords">
        <h3>19 dic 2026 · Riego</h3>
        <p>
          La DGA ordenó el cierre desde la notificación. La orden por sí sola no
          confirma la maniobra. <Source source={resolution} />
        </p>
        {mercedes && (
          <p>
            Las Mercedes · Cese informado por la prensa, hora sin verificar.{" "}
            <Source source={mercedes.source} />
          </p>
        )}
      </section>
      <small>
        Sin una bitácora completa no se puede reconstruir el estado de cada
        compuerta. El ejemplo de transporte usa valores ficticios.
      </small>
    </>
  );
}

function timeAt(offset: number) {
  return clock(discharge, offset).slice(-5);
}

function StopFilter({
  offset,
  select,
}: {
  offset: number;
  select: (time: number) => void;
}) {
  const names = stopsNear(offset).map((op) => op.name);
  return (
    <section className="labFilter">
      <label>
        Consultar ceses{" "}
        <b>
          {timeAt(offset)} ± {radiusMinutes} min
        </b>
        <input
          type="range"
          aria-label="Minutos desde el inicio del rebalse"
          aria-valuetext={timeAt(offset)}
          min={0}
          max={firstDayClosure("23:59") - radiusMinutes}
          value={offset}
          onChange={(e) => select(e.target.valueAsNumber)}
        />
      </label>
      <p aria-live="polite">
        {names.length
          ? "Ceses en el intervalo · " + new Intl.ListFormat("es").format(names)
          : "Sin ceses registrados en este intervalo."}
      </p>
    </section>
  );
}

export function PassageRecords() {
  const [offset, select] = useState(() => firstDayClosure(stops[0].time));
  const [first, last] = detection.hoursAfterStart;
  return (
    <>
      <section className="labRecords">
        <div className="labTitle">
          <h3>Los Bronces · 25 nov 2026</h3>
          <Source source={discharge.sources[0]} />
        </div>
        <p>
          Rebalse de solución de lixiviación en el muro Cut Off de{" "}
          <strong>
            {discharge.start.slice(-5)} a {discharge.end.slice(-5)}
          </strong>
          , según la cronología del titular.
        </p>
        <div className="labEstimate">
          <div className="labTitle">
            <b>
              San Enrique · ≈ {timeAt(first * 60)} a {timeAt(last * 60)}
            </b>
            <Source source={detection.source} />
          </div>
          <p>
            La SMA describe cambios en el pH y el manganeso unas {first} a{" "}
            {last} horas después del incidente. El intervalo se calcula desde el
            inicio del rebalse. La hora exacta de llegada se desconoce.
          </p>
        </div>
      </section>
      <StopFilter offset={offset} select={select} />
      <StopList select={select} />
      <div className="labLinks">
        <a href="?view=los-bronces" target="_blank" rel="noreferrer">
          Ver simulación en el mapa <ArrowUpRight />
        </a>
        <a
          href={
            "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(caseFile))
          }
          download="los-bronces-2026-11-25.json"
        >
          <Download /> Descargar registros y fuentes
        </a>
      </div>
    </>
  );
}

export function WaterRecords({ record }: { record: Monitoring }) {
  const [code, select] = useState(Object.keys(record.stations)[0]);
  const [date, change] = useState(record.followups.at(-1)?.date ?? record.date);
  const day = surveyOn(record, date)!;
  return (
    <>
      <section className="labRecords">
        <div className="labTitle">
          <h3>Planta San Enrique</h3>
          <Source source={samples.source} />
        </div>
        <p>Autocontroles del 25 nov 2026 · Hora de Santiago</p>
        <table className="measurements">
          <thead>
            <tr>
              <th>Hora</th>
              <th>Manganeso disuelto ({samples.unit})</th>
              <th>pH</th>
            </tr>
          </thead>
          <tbody>
            {samples.rows.map((row) => (
              <tr key={row.time}>
                <th scope="row">{row.time}</th>
                <td>{row.dissolvedMn.toLocaleString("es-CL")}</td>
                <td>{row.ph?.toLocaleString("es-CL") ?? "Sin dato"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <small>
          Se muestran las mediciones individuales citadas en la página 92. Estos
          valores no determinan la aptitud del agua para un uso específico.
        </small>
      </section>
      <section className="labRecords">
        <h3>Canales de riego · ACHIPIA</h3>
        <label>
          Estación ACHIPIA
          <select value={code} onChange={(e) => select(e.target.value)}>
            {Object.entries(record.stations).map(([id, s]) => (
              <option value={id} key={id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <SurveyDate record={record} day={day} change={change} />
        <Results station={day.stations[code]} record={record} date={date} />
        <small>
          Selecciona una hora para abrir la tabla original. «&lt;» indica un
          resultado inferior al límite informado.
        </small>
      </section>
    </>
  );
}
