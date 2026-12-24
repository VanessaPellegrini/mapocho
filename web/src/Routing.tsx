import {
  routingPlan,
  planQuery,
  type RoutingPlan,
  type Basin,
  type Reach,
  type Trace,
} from "./model";
import { useState, useEffect } from "react";
import { useRequest } from "./session";
import input from "../../fixtures/routing.json";

type Amount = { m3: number; kg: number };
type Sample = { m3_s: number; kg: number; mg_l: number | null };
type Node = { outlet: boolean; total: Amount; series: Sample[] };
type Run = {
  nodes: Record<string, Node>;
  balance: { input: Amount; out: Amount; transit: Amount; error: Amount };
  version: string;
  input_sha256: string;
  output_sha256: string;
};
type Trial = {
  query: object;
  result: Run;
  context?: Omit<RoutingPlan, "query">;
};
type Settings = { closed: number; share: number; clean: number };
type FileQuery = Record<string, unknown> & { kind: "routing" };

const names: Record<string, string> = {
  upper: "Cabecera",
  junction: "Mezcla",
  divider: "Canal",
  north: "Norte",
  south: "Sur",
  river: "Río",
};
const decimal = (n: number) =>
  n.toLocaleString("es-CL", { maximumSignificantDigits: 5 });

function scenario({ closed, share, clean }: Settings, lag: number) {
  const links = structuredClone(input.links);
  links[0].lag = lag;
  links[1].allocation = { share: share / 100 };
  links[1].closed = closed === 7 ? [] : [[closed, 7]];
  const sources = structuredClone(input.sources);
  sources[1].m3_s = clean;
  return { ...input, links, sources };
}
function useTrial(query: object) {
  const { result, error } = useRequest<Run>({
    kind: "routing",
    scenario: query,
  });
  return { trial: result ? { query, result } : undefined, error };
}
function Download({
  data,
  title,
  file,
}: {
  data: object;
  title: string;
  file: string;
}) {
  const text = JSON.stringify(data);
  const [url, setUrl] = useState("");
  useEffect(() => {
    const href = URL.createObjectURL(
      new Blob([text], { type: "application/json" }),
    );
    setUrl(href);
    return () => URL.revokeObjectURL(href);
  }, [text]);
  return (
    <a href={url} download={file}>
      {title}
    </a>
  );
}
function Ledger({ run }: { run: Run }) {
  const b = run.balance;
  return (
    <details>
      <summary>Balance al final del cálculo</summary>
      <table className="measurements">
        <caption>Entradas, salidas y agua en tránsito</caption>
        <thead>
          <tr>
            <th>Concepto</th>
            <th>Agua · m³</th>
            <th>Trazador · kg</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ["Ingresó", b.input],
              ["Salió", b.out],
              ["En tránsito", b.transit],
            ] as const
          ).map(([key, row]) => (
            <tr key={key}>
              <th>{key}</th>
              <td>{decimal(row.m3)}</td>
              <td>{decimal(row.kg)}</td>
            </tr>
          ))}
          <tr>
            <th>Residuo</th>
            <td>{b.error.m3.toExponential(2)}</td>
            <td>{b.error.kg.toExponential(2)}</td>
          </tr>
        </tbody>
      </table>
      <small>
        El residuo es la entrada menos las salidas y lo que sigue en tránsito.
        Tolerancia de 10⁻⁹ por el mayor entre 1 y la entrada de cada magnitud.
      </small>
    </details>
  );
}
function Curve({ series, index }: { series: Sample[]; index: number }) {
  const peak = Math.max(...series.map((s) => s.kg), 1e-12);
  return (
    <div className="flowBars" aria-hidden="true">
      {series.map((s, i) => (
        <span key={i} className={i === index ? "now" : ""}>
          <i style={{ height: (100 * s.kg) / peak + "%" }} />
        </span>
      ))}
    </div>
  );
}
function useCursor(id: string, initial: number) {
  const [key, pick] = useState(id);
  const [time, seek] = useState(initial);
  return { key, pick, time, seek };
}
type Cursor = ReturnType<typeof useCursor>;
function Station({
  node,
  seconds,
  cursor,
}: {
  node: Node;
  seconds: number;
  cursor: Cursor;
}) {
  const { time, seek } = cursor;
  const row = node.series[time];
  return (
    <div className="flowStation">
      <div className="line">
        <b>{decimal(row.m3_s)} m³/s</b>
        <b>{row.mg_l === null ? "Sin agua" : decimal(row.mg_l) + " mg/L"}</b>
      </div>
      <Curve series={node.series} index={time} />
      <label>
        {seconds === 60
          ? "Minuto " + time
          : "Paso " + time + " · " + time * seconds + " s"}{" "}
        <b>{decimal(row.kg)} kg en el paso</b>
        <input
          type="range"
          aria-label={
            seconds === 60 ? "Minuto de consulta" : "Paso de consulta"
          }
          min={0}
          max={node.series.length - 1}
          value={time}
          onChange={(e) => seek(+e.target.value)}
        />
      </label>
      <small>
        Las barras muestran la masa que pasó por el nodo en cada intervalo.
      </small>
    </div>
  );
}
function Series({
  run,
  seconds,
  labels,
  position,
}: {
  position?: Cursor;
  run: Run;
  seconds: number;
  labels: Map<string, string>;
}) {
  const ids = Object.keys(run.nodes);
  const custom = useCursor(ids[0], 0);
  const cursor = position ?? custom;
  const { key, pick } = cursor;
  return (
    <div className="flowSeries">
      <label>
        Consultar nodo
        <select value={key} onChange={(e) => pick(e.target.value)}>
          {ids.map((id) => (
            <option key={id} value={id}>
              {labels.get(id) ?? id}
            </option>
          ))}
        </select>
      </label>
      <Station node={run.nodes[key]} seconds={seconds} cursor={cursor} />
      <table className="measurements">
        <caption>
          Salidas acumuladas · {seconds * run.nodes[key].series.length} s
        </caption>
        <thead>
          <tr>
            <th>Destino</th>
            <th>Agua · m³</th>
            <th>Masa · kg</th>
          </tr>
        </thead>
        <tbody>
          {ids
            .filter((id) => run.nodes[id].outlet)
            .map((id) => (
              <tr key={id}>
                <th>{labels.get(id) ?? id}</th>
                <td>{decimal(run.nodes[id].total.m3)}</td>
                <td>{decimal(run.nodes[id].total.kg)}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <Ledger run={run} />
    </div>
  );
}
function Preset({
  settings,
  set,
}: {
  settings: Settings;
  set: (s: Settings) => void;
}) {
  const { closed, share, clean } = settings;
  return (
    <>
      <p>
        Un pulso de 1,44 kg viaja por un río ficticio de 6 m³/s. Un afluente
        aporta agua limpia antes del desvío. El canal reparte el agua entre
        Norte (40 %) y Sur (60 %).
      </p>
      <label>
        Inicio del cierre{" "}
        <b>
          {closed === 7
            ? "Siempre abierta"
            : "Minuto " + closed + " hasta el 7"}
        </b>
        <input
          aria-label="Inicio del cierre"
          type="range"
          min={3}
          max={7}
          value={closed}
          onChange={(e) => set({ ...settings, closed: +e.target.value })}
        />
      </label>
      <label>
        Desvío hacia el canal <b>{share} %</b>
        <input
          aria-label="Desvío hacia el canal"
          type="range"
          min={0}
          max={100}
          step={5}
          value={share}
          onChange={(e) => set({ ...settings, share: +e.target.value })}
        />
      </label>
      <label>
        Aporte limpio <b>{clean} m³/s</b>
        <input
          aria-label="Aporte limpio"
          type="range"
          min={1}
          max={12}
          value={clean}
          onChange={(e) => set({ ...settings, clean: +e.target.value })}
        />
      </label>
    </>
  );
}
function Files({ trial, variants }: { trial: Trial; variants: Trial[] }) {
  const data = {
    ...trial,
    variants,
    scope: "synthetic complete mixing, fixed delays, no risk classification",
  };
  return (
    <div className="flowFiles">
      <Download
        data={trial.query}
        title="Entrada para el CLI"
        file="routing.json"
      />
      <Download data={data} title="Descargar cálculo" file="run.json" />
    </div>
  );
}
function Example({
  settings,
  set,
  cursor,
}: {
  settings: Settings;
  set: (s: Settings) => void;
  cursor: Cursor;
}) {
  const base = useTrial(scenario(settings, 2));
  const early = useTrial(scenario(settings, 1));
  const late = useTrial(scenario(settings, 3));
  const problem = [base, early, late].some((t) => t.error);
  return (
    <>
      <Preset settings={settings} set={set} />
      {problem && <p role="alert">No se pudo calcular el ejemplo.</p>}
      {base.trial && early.trial && late.trial && (
        <ExampleReport
          cursor={cursor}
          settings={settings}
          main={base.trial}
          early={early.trial}
          late={late.trial}
        />
      )}
    </>
  );
}
function ExampleReport({
  cursor,
  settings,
  main,
  early,
  late,
}: {
  cursor: Cursor;
  settings: Settings;
  main: Trial;
  early: Trial;
  late: Trial;
}) {
  return (
    <>
      <div className="flowSensitivity">
        <strong>Masa que entra al canal</strong>
        <div>
          {[early, main, late].map((t, i) => (
            <section key={i}>
              <small>Viaje · {i + 1} min</small>
              <b>{decimal(t.result.nodes.divider.total.kg)} kg</b>
            </section>
          ))}
        </div>
        <p>
          El caso central tarda 2 min hasta el desvío. Las variantes cambian
          solo ese viaje. Un cierre desvía al río los nuevos ingresos y el agua
          que ya pasó sigue en el canal.
        </p>
      </div>
      <Diagram cursor={cursor} run={main.result} settings={settings} />
      <Series
        run={main.result}
        seconds={input.seconds}
        labels={new Map(Object.entries(names))}
        position={cursor}
      />
      <Files trial={main} variants={[early, late]} />
    </>
  );
}
type ScenarioFile = { query: FileQuery; context?: Omit<RoutingPlan, "query"> };
function Uploaded({ query, context }: ScenarioFile) {
  const { trial, error } = useTrial(query);
  if (error)
    return (
      <>
        <p role="alert">
          El motor rechazó el escenario. Revisá los tiempos, caudales y desvíos.
        </p>
        <Download
          title="Descargar entrada rechazada"
          data={{ status: "rejected", query, context }}
          file="rejected.json"
        />
      </>
    );
  if (!trial) return <p role="status">Calculando…</p>;
  return (
    <>
      <strong>
        Red local · {Object.keys(trial.result.nodes).length} nodos
      </strong>
      <Series
        run={trial.result}
        seconds={Number(query.seconds)}
        labels={new Map(context?.reaches.map((r) => [r.id, r.name]))}
      />
      {context && (
        <small>
          Topología de la versión {context.release}. Parámetros locales sin
          validar.
        </small>
      )}
      <Files trial={{ ...trial, context }} variants={[]} />
    </>
  );
}
function valid(value: unknown): value is FileQuery {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    value.kind === "routing"
  );
}
function readScenario(value: unknown, plan: RoutingPlan): ScenarioFile {
  if (valid(value)) return { query: value };
  const scenario = planQuery(value, plan);
  if (!valid(scenario)) throw Error("Wrong model");
  const { format, release, start, reaches, inflows } = plan;
  return {
    query: scenario,
    context: { format, release, start, reaches, inflows },
  };
}
function Worksheet({ plan, reach }: { plan: RoutingPlan; reach: Reach }) {
  const links = plan.query.links.length;
  if (!links)
    return (
      <p>El tramo elegido no tiene conexiones aguas abajo en esta versión.</p>
    );
  return (
    <>
      <p>
        Red seleccionada · {links} conexiones. Fuentes requeridas ·{" "}
        {plan.query.sources.length}. Faltan caudales, cargas, tiempos de viaje,
        fracciones de desvío y períodos de cierre. Para esta red usá hasta{" "}
        {Math.min(
          720,
          Math.floor(69120 / plan.reaches.length),
          Math.floor(92160 / links),
        )}{" "}
        pasos.
      </p>
      <Download
        title={"Plantilla desde " + reach.name}
        data={plan}
        file="scenario-template.json"
      />
      <p>
        Completá los campos nulos. Se conservan la versión, las conexiones y los
        aportes externos. El resultado sigue siendo experimental.
      </p>
    </>
  );
}
export function Routing({ reach, basin }: { reach: Reach; basin: Basin }) {
  const { result, error } = useRequest<Trace>({
    kind: "trace",
    start: reach.id,
    upstream: false,
  });
  if (error)
    return <p role="alert">No se pudo preparar la red seleccionada.</p>;
  if (!result) return <p role="status">Preparando la plantilla…</p>;
  return (
    <Playground plan={routingPlan(basin, reach.id, result)} reach={reach} />
  );
}
function Playground({ plan, reach }: { plan: RoutingPlan; reach: Reach }) {
  const [settings, set] = useState<Settings>({
    closed: 5,
    share: 25,
    clean: 4,
  });
  const cursor = useCursor("divider", 5);
  const [file, load] = useState<ScenarioFile>();
  const [busy, wait] = useState(false);
  const [invalid, fail] = useState(false);
  async function open(input: File) {
    wait(true);
    load(undefined);
    fail(false);
    try {
      if (input.size > 262144) throw Error("Too large");
      const value: unknown = JSON.parse(await input.text());
      load(readScenario(value, plan));
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="flowLab">
      <details>
        <summary>Probar otra red sintética</summary>
        <Worksheet plan={plan} reach={reach} />
        <p>
          Abrí una entrada para el CLI de hasta 256 KiB. Se calcula localmente.
          El archivo de cálculo incluye el escenario completo.
        </p>
        <input
          aria-label="Archivo de escenario"
          type="file"
          accept=".json"
          disabled={busy}
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            e.target.value = "";
            if (chosen) void open(chosen);
          }}
        />
      </details>
      {invalid && (
        <p role="alert">
          Archivo incompatible. Usá un escenario de mezcla y desvíos.
        </p>
      )}
      {file && (
        <button className="compare" onClick={() => load(undefined)}>
          Volver al ejemplo
        </button>
      )}
      {file ? (
        <Uploaded {...file} />
      ) : (
        <Example settings={settings} set={set} cursor={cursor} />
      )}
      <small>
        Mezcla completa, tiempos fijos y cauces inicialmente vacíos. El Mapocho
        requiere caudales, cargas, tiempos de viaje y registros de operación
        verificados. Este ejercicio no estima exposición.
      </small>
    </div>
  );
}

const positions: Record<string, string> = {
  upper: "1/1",
  junction: "2/2",
  divider: "3/1",
  river: "3/3",
  north: "4/1",
  south: "4/2",
};
function Diagram({
  cursor,
  run,
  settings,
}: {
  cursor: Cursor;
  run: Run;
  settings: Settings;
}) {
  const closed = cursor.time >= settings.closed && cursor.time < 7;
  return (
    <section aria-label="Red de prueba" className="diagram">
      <div className="line">
        <b>Minuto {cursor.time}</b>
        <small>Compuerta {closed ? "cerrada" : "abierta"}</small>
      </div>
      <div className="flowDiagram">
        <svg
          viewBox="0 0 300 260"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <g fill="none" stroke="#79a3bb" strokeWidth="2">
            <path d="M50 32.5 V65 H150 V97.5 M250 32.5 V65 H150 M150 97.5 V130 H250 V162.5 M50 162.5 V227.5 M50 195 H150 V227.5" />
            <path
              d="M150 130 H50 V162.5"
              stroke={closed ? "#bb5d22" : "#79a3bb"}
              strokeDasharray={closed ? "4 4" : undefined}
            />
          </g>
        </svg>
        <div className="flowTributary">
          Afluente<small>{settings.clean} m³/s</small>
        </div>
        {Object.entries(positions).map(([id, gridArea]) => {
          const sample = run.nodes[id].series[cursor.time];
          return (
            <button
              key={id}
              style={{ gridArea }}
              aria-label={"Ver " + names[id]}
              aria-pressed={id === cursor.key}
              onClick={() => cursor.pick(id)}
            >
              {names[id]}
              <small>
                {sample.mg_l === null
                  ? "Sin agua"
                  : decimal(sample.kg * 1000) + " g"}
              </small>
            </button>
          );
        })}
      </div>
      <small>
        Masa por minuto. Elegí un nodo para ver su serie. La compuerta está en
        el desvío de Mezcla a Canal.
      </small>
    </section>
  );
}
