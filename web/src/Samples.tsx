import { ChevronRight, FlaskConical } from "lucide-react";
import {
  ageInDays,
  sampleMode,
  type Basin,
  type SampleEntry,
  type SampleMode,
} from "./model";
import { dayNote, showRiverFlow } from "./Playback";
import { Results } from "./MonitoringView";
import { format } from "./session";

type Context = { basin: Basin; date: string; entries: SampleEntry[] };
function age(sample: string, date: string) {
  const days = ageInDays(sample, date);
  if (!days) return "Del día";
  return days === 1 ? "Hace 1 día" : `Hace ${days} días`;
}
export function SampleBar({
  basin,
  date,
  entries,
  mode,
  change,
  open,
  play,
}: Context & {
  mode: SampleMode;
  change: (value: SampleMode) => void;
  open: () => void;
  play: boolean;
}) {
  const latest = entries[0]?.date;
  return (
    <div className="sampleBar">
      <label>
        <span>
          <FlaskConical /> Muestras
        </span>
        <select
          aria-label="Mostrar muestras"
          value={mode}
          onChange={(e) => change(sampleMode(e.target.value))}
        >
          <option value="cumulative">Acumulado</option>
          <option value="daily">Diario</option>
          <option value="hidden">Oculto</option>
        </select>
      </label>
      {mode !== "hidden" && (
        <button
          aria-label="Ver muestras de la cuenca"
          disabled={!latest}
          onClick={open}
        >
          <span>
            {latest && (
              <small>
                {format(latest)}
                <span className="sampleAge">{age(latest, date)}</span>
              </small>
            )}
            <strong>
              {latest
                ? dayNote(basin, latest)
                : "Sin muestras en la cronología"}
            </strong>
          </span>
          {latest && <ChevronRight />}
        </button>
      )}
      {play && showRiverFlow && (
        <small className="directionKey">
          Sentido ilustrativo del río · Sin tiempos de viaje
        </small>
      )}
    </div>
  );
}

function title(entry: SampleEntry) {
  switch (entry.kind) {
    case "river":
      return entry.reading.site;
    case "field":
      return entry.id + " · " + entry.site.name;
    case "canal":
      return entry.station.name;
  }
}

function Source({
  source,
  issued,
  date,
  name,
}: {
  source: string;
  issued: string;
  date: string;
  name: string;
}) {
  return (
    <p>
      <a href={source} target="_blank" rel="noreferrer">
        {name} · {format(issued)}
      </a>
      {issued > date && " · Documento posterior a la fecha elegida"}
    </p>
  );
}
function SampleData({
  entry,
  basin,
  date,
  pick,
}: {
  entry: SampleEntry;
  basin: Basin;
  date: string;
  pick: (id: string) => void;
}) {
  switch (entry.kind) {
    case "river": {
      const r = entry.reading;
      return (
        <>
          <p>
            {r.parameter} · {r.fraction} ·{" "}
            <b>
              {r.value.toLocaleString("es-CL")} {r.unit}
            </b>{" "}
            · {r.time}
          </p>
          <p>Sin coordenadas precisas en el visor.</p>
          <Source
            name={r.author}
            source={r.url}
            issued={r.issued}
            date={date}
          />
        </>
      );
    }
    case "field":
      return (
        <>
          <p>
            DGA · pH de terreno <b>{entry.site.ph?.toLocaleString("es-CL")}</b>
          </p>
          <a href={basin.inspection.source} target="_blank" rel="noreferrer">
            SMA · {basin.inspection.document} · pág. 26
          </a>
        </>
      );
    case "canal": {
      const { station } = entry;
      const { monitoring } = basin;
      const canal = station.canal;
      return (
        <>
          <p>
            {canal
              ? "Coincidencia por nombre con el canal. Sin coordenadas de muestreo."
              : "Sin canal asignado. No se ubicó en el mapa."}
          </p>
          <Results station={station} record={monitoring} />
          <Source
            name="ACHIPIA · Minuta 12"
            source={monitoring.source}
            issued={monitoring.issued}
            date={date}
          />
          {canal && (
            <button className="compare" onClick={() => pick(canal)}>
              Explorar canal
            </button>
          )}
        </>
      );
    }
  }
}

export function SampleList({
  entries,
  basin,
  date,
  selected,
  pick,
}: Context & { selected: string[]; pick: (id: string) => void }) {
  const visible = selected.length
    ? entries.filter((e) => selected.includes(e.id))
    : entries;
  return (
    <div className="sampleList">
      <p>
        Consulta del {format(date)}. Cada valor corresponde al lugar y día de la
        toma. El violeta más intenso destaca la fecha de muestreo más reciente.
      </p>
      {visible.map((entry, i) => (
        <details
          key={entry.id}
          open={i === 0}
          className={entry.date === entries[0].date ? "newest" : ""}
        >
          <summary>
            <span>{title(entry)}</span>
            <small>
              {format(entry.date)} · <span>{age(entry.date, date)}</span>
            </small>
          </summary>
          <SampleData entry={entry} basin={basin} date={date} pick={pick} />
        </details>
      ))}
    </div>
  );
}
