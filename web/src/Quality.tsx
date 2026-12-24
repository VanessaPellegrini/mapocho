import { useState } from "react";
import fixture from "../../fixtures/quality.json";
import { documentHistory } from "./model";
import { format, useRequest } from "./session";

const uses = {
  irrigation: "Riego",
  drinking: "Consumo humano",
  ecosystem: "Ecosistemas",
  recreation: "Recreación",
  livestock: "Ganadería",
};
const labels = {
  above: "Supera el límite del ejemplo",
  within: "Dentro del límite del ejemplo",
  below_detection: "Bajo detección",
  indeterminate: "Detección insuficiente para comparar",
  missing: "Sin dato",
  incompatible: "Referencia incompatible",
  no_reference: "Sin referencia",
  withdrawn: "Retirado",
  superseded: "Reemplazado",
};
type Entry = {
  id: string;
  revision: number;
  issued: number;
  assessment: keyof typeof labels;
};
function value(entry: Entry) {
  const record = fixture.records.find(
    (r) => r.id === entry.id && r.revision === entry.revision,
  );
  const data = record?.result;
  if (!data || typeof data === "string") return "";
  const quantity = data.value === undefined ? "< " + data.below : data.value;
  return " · " + quantity + " " + record.unit;
}
export function Quality() {
  const [cutoff, setCutoff] = useState(7);
  const [usage, setUsage] = useState(fixture.usage);
  const query = { ...fixture, usage, as_of: cutoff };
  const { result, error } = useRequest<Entry[]>(query);
  return (
    <>
      <p>
        Dos laboratorios analizan el compuesto ficticio X en el sitio S el día
        5. La referencia R1 del ejercicio fija un máximo de 1 mg/L para riego en
        agua superficial, fracción disuelta y método lab-X.
      </p>
      <label>
        Uso del agua
        <select value={usage} onChange={(e) => setUsage(e.target.value)}>
          {Object.entries(uses).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Día de corte · {cutoff}
        <input
          type="range"
          min={5}
          max={9}
          value={cutoff}
          onChange={(e) => setCutoff(+e.target.value)}
        />
      </label>
      {error && <p role="alert">No se pudieron comparar los resultados.</p>}
      {result?.length === 0 && <p>Sin documentos emitidos al día de corte.</p>}
      {result?.map((row) => (
        <section key={row.id + row.revision} className="passage">
          <small>
            {row.id} · Revisión {row.revision} · Día {row.issued}
            {value(row)}
          </small>
          <div>
            <strong>{labels[row.assessment]}</strong>
          </div>
        </section>
      ))}
      <small>
        Un valor bajo detección conserva el límite del ensayo. No equivale a
        cero. Esta simulación no clasifica el agua del Mapocho.
      </small>
      <a
        download="calidad-sintetica.json"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(query))
        }
      >
        Descargar entradas para Rust
      </a>
    </>
  );
}
export function DocumentHistory({ date }: { date: string }) {
  const rows = documentHistory(date);
  return (
    <details>
      <summary>Historial documental de San Enrique</summary>
      <p>
        Mediciones de manganeso citadas en documentos con fecha hasta el{" "}
        {format(date)}. La fecha del documento puede diferir de la fecha de
        publicación. Estas fuentes son independientes del índice DGA.
      </p>
      {!rows.length && <p>Sin documentos incorporados a esa fecha.</p>}
      {rows.map((row) => (
        <div className="passage" key={row.date}>
          <a href={row.url} target="_blank" rel="noreferrer">
            {row.author} · {format(row.issued)}
          </a>
          <div>
            Muestra del {format(row.date)} · {row.value.toLocaleString("es-CL")}{" "}
            {row.unit} · Fracción {row.fraction}
          </div>
        </div>
      ))}
    </details>
  );
}
