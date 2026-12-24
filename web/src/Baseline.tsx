import { useState } from "react";
import { useRequest } from "./session";

type Scope = { release: string; reach: string; date: string };
const reasons = {
  target: "Medición objetivo",
  before_event: "Objetivo anterior al evento",
  missing: "Sin dato",
  withdrawn: "Retirado",
  superseded: "Reemplazado",
  incomplete: "Ficha incompleta",
  site: "Otra estación",
  protocol: "Protocolo incompatible",
  outside: "Fuera de los cinco años previos",
  month: "Otro mes",
  flow_missing: "Sin caudal",
  flow_range: "Fuera del intervalo de caudal",
  bounded: "Bajo límite · Sin diferencia",
  comparable: "Comparable",
  unavailable: "Sin resultado objetivo al corte",
};
type Status = keyof typeof reasons;
type Result = { value: number } | { below: number } | "missing" | "withdrawn";
type Reading = {
  id: string;
  revision: number;
  source: string;
  site: string;
  sampled: string;
  issued: string;
  medium: string;
  parameter: string;
  unit: string;
  fraction: string | null;
  method: string | null;
  flow: { m3_s: number; source: string } | null;
  result: Result;
};
type Row = { record: Reading; status: Status; delta: number | null };
type Report = {
  event: string;
  as_of: string;
  flow_range: [number, number];
  flow_basis: string;
  target_status: Status;
  years: { start: string; end: string; quantified: number; bounded: number }[];
  rows: Row[];
};
function blank({ release, reach, date }: Scope) {
  const data = {
    kind: "baseline",
    release,
    reach,
    as_of: date,
    event: "",
    target: "",
    flow_basis: "",
    flow_range: [null, null],
    records: [
      {
        id: "",
        revision: 1,
        sampled: "",
        issued: "",
        site: "",
        source: "",
        medium: "",
        parameter: "",
        unit: "",
        method: null,
        fraction: null,
        flow: null,
        result: "missing",
      },
    ],
  };
  return (
    "data:application/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify(data, null, 2))
  );
}
const number = (v: number) =>
  v.toLocaleString("es-CL", { maximumSignificantDigits: 12 });
function value(result: Result, unit: string) {
  if (typeof result === "string") return reasons[result];
  const amount =
    "below" in result ? "<" + number(result.below) : number(result.value);
  return amount + " " + unit;
}
function Quantity({ row }: { row: Row }) {
  const { record: r, delta } = row;
  return (
    <>
      <b>
        {r.parameter} · {value(r.result, r.unit)}
      </b>
      <div>
        {row.status === "unavailable"
          ? "Sin objetivo comparable"
          : reasons[row.status]}
      </div>
      {delta !== null && (
        <b>
          Diferencia · {delta > 0 ? "+" : ""}
          {number(delta)} {r.unit}
        </b>
      )}
    </>
  );
}
function Item({ row }: { row: Row }) {
  const r = row.record;
  return (
    <article className="historicRow">
      <small>
        {r.site} · {r.sampled}
      </small>
      <Quantity row={row} />
      <small>
        {r.medium} · {r.fraction ?? "Sin fracción"} · {r.method ?? "Sin método"}
      </small>
      <small>
        {r.flow
          ? number(r.flow.m3_s) + " m³/s · " + r.flow.source
          : "Caudal no registrado"}
      </small>
      <small>
        {r.id} · Revisión {r.revision} · {r.issued}
        <br />
        {r.source}
      </small>
    </article>
  );
}
function Coverage({ report }: { report: Report }) {
  const counts = report.years.reduce((s, y) => s + y.quantified, 0);
  const bounds = report.years.reduce((s, y) => s + y.bounded, 0);
  return (
    <>
      <h3>Cobertura previa</h3>
      <b>
        {counts} {counts === 1 ? "diferencia" : "diferencias"} · {bounds} bajo
        límite
      </b>
      <table className="measurements">
        <caption>Períodos de un año · Fin excluido</caption>
        <thead>
          <tr>
            <th>Inicio</th>
            <th>Con valor</th>
            <th>Bajo límite</th>
          </tr>
        </thead>
        <tbody>
          {report.years.map((y) => (
            <tr key={y.start}>
              <th scope="row">{y.start}</th>
              <td>{y.quantified}</td>
              <td>{y.bounded}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        Hasta el evento del {report.event}. Un cero indica falta de resultados
        comparables en esta serie. Cada diferencia resta el valor histórico al
        objetivo. Las mediciones bajo límite se cuentan aparte.
      </small>
    </>
  );
}
function History({ report }: { report: Report }) {
  const [count, show] = useState(10);
  const target = report.rows.find((row) => row.status === "target");
  const items = report.rows.filter((row) => row.status !== "target");
  return (
    <section className="historyReport">
      <b>Serie privada · Corte {report.as_of}</b>
      {target && <Item row={target} />}
      {report.target_status !== "target" && (
        <p role="status">{reasons[report.target_status]}</p>
      )}
      <small>
        Mismo mes, punto, parámetro, medio, unidad, método y fracción. Caudal
        entre {report.flow_range.map(number).join(" y ")} m³/s según{" "}
        {report.flow_basis}.
      </small>
      {report.target_status === "target" && <Coverage report={report} />}
      <h3>Historial · {items.length}</h3>
      {items.slice(0, count).map((row) => (
        <Item
          key={JSON.stringify([row.record.id, row.record.revision])}
          row={row}
        />
      ))}
      {items.length > count && (
        <button className="compare" onClick={() => show(count + 10)}>
          Ver más resultados
        </button>
      )}
    </section>
  );
}
function Calculation({ series, date }: { series: object; date: string }) {
  const { result, error } = useRequest<Report>({
    kind: "baseline",
    series: { ...series, as_of: date },
  });
  if (error)
    return (
      <p role="alert">
        Serie incompatible. Revisa fechas, valores, fuentes y orden de las
        revisiones.
      </p>
    );
  if (!result) return <p role="status">Comparando mediciones…</p>;
  return <History key={date} report={result} />;
}
function context(data: unknown, scope: Scope) {
  if (!data || typeof data !== "object") throw Error("Missing series");
  const series: Record<string, unknown> = Object.fromEntries(
    Object.entries(data),
  );
  if (
    series.kind !== "baseline" ||
    series.reach !== scope.reach ||
    series.release !== scope.release
  )
    throw Error("Wrong selection");
  return series;
}
function Input(scope: Scope) {
  const [series, select] = useState<object>();
  const [error, fail] = useState(false);
  const [busy, wait] = useState(false);
  async function load(file: File) {
    select(undefined);
    fail(false);
    wait(true);
    try {
      if (file.size > 2097152) throw Error("Large file");
      const data: unknown = JSON.parse(await file.text());
      select(context(data, scope));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <section aria-label="Serie histórica" className="seriesInput">
      <p>
        Usa una serie propia de hasta 2 MiB. La fecha del mapa fija el corte de
        documentos. El cálculo queda en este navegador y se descarta al cerrar
        esta consulta. No clasifica la calidad del agua.
      </p>
      <a href={blank(scope)} download="serie-local.json">
        Plantilla de mediciones
      </a>
      <small>
        Indica la fecha del evento, la medición objetivo y el intervalo de
        caudal con su fuente. Usa null si desconoces el método o la fracción.
      </small>
      <label>
        Abrir serie local
        <input
          type="file"
          accept=".json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void load(file);
          }}
        />
      </label>
      {error && (
        <p role="alert">
          Revisa el tramo, versión, formato y tamaño de la serie.
        </p>
      )}
      {series && (
        <>
          <button className="compare" onClick={() => select(undefined)}>
            Descartar serie
          </button>
          <Calculation series={series} date={scope.date} />
        </>
      )}
    </section>
  );
}
export function Baseline(scope: Scope) {
  const [open, set] = useState(false);
  return (
    <details className="baseline" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>Línea de base local</summary>
      {open && <Input {...scope} />}
    </details>
  );
}
