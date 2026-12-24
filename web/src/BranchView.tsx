import { NetworkView } from "./NetworkView";
import { summarize } from "./irrigation";
import { useState } from "react";
import { bounds, normalize, type Reach, type Basin } from "./model";
import type { Work, Area } from "./irrigation";
import type { Irrigation } from "./IrrigationView";
import type { Camera } from "./terrain";

type MapProps = {
  layer: Irrigation;
  basin: Basin;
  setCam: (cam: Camera) => void;
};
type Status = "delivered" | "withheld" | "conflict" | "unknown";
type Verdict = Record<Status, string>;
function areaCamera(area: Area): Camera {
  const box = bounds([
    { id: String(area.id), name: area.province, lines: area.parts.flat() },
  ]);
  const k = Math.min(100, 370 / Math.max(box.width, box.height, 1));
  return { x: box.x, y: box.y, k, angle: 0, tilt: 0 };
}

function ServiceList({
  layer,
  basin,
  setCam,
  verdict,
}: MapProps & { verdict: Verdict }) {
  const areas = layer.branch.areas;
  const all = new Map(layer.inventory!.zones.map((a) => [a.id, a]));
  const names = new Map(basin.canals.map((c) => [c.id, c.name]));
  function locate(area: Area) {
    layer.choose(area);
    setCam(areaCamera(area));
  }
  if (!areas.size) return <strong>Sin áreas vinculadas para esta fecha</strong>;
  return (
    <>
      <h3>Áreas vinculadas · {areas.size}</h3>
      <p>
        Según el archivo local. El borde azul identifica una conexión declarada.
        La entrega y la exposición se evalúan por separado.
      </p>
      <div className="supplied">
        {Array.from(areas, ([id, routes]) => (
          <article key={id}>
            {routes.map((route) => (
              <button key={route.canal} onClick={() => locate(all.get(id)!)}>
                Área {id} · {verdict[route.status]}
                <small>{names.get(route.canal)}</small>
              </button>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}
function workLabel(item: Work) {
  return item.kind + " · " + item.name + " · " + item.code.slice(-2);
}
function WorkList({ layer, setCam }: MapProps) {
  const [query, search] = useState("");
  const [showIssues, toggle] = useState(false);
  const [count, limit] = useState(10);
  const { sites, review } = layer.branch;
  const list = showIssues ? review : sites;
  const q = normalize(query.trim());
  const matches = list.filter((w) =>
    normalize(workLabel(w) + " " + w.code).includes(q),
  );
  function locate(work: Work) {
    layer.choose(work);
    if (work.flags.length) return;
    const [x, y] = work.point;
    setCam({ x, y, k: 45, angle: 0, tilt: 0 });
  }
  return (
    <details>
      <summary>Obras de la CNR</summary>
      <p>
        En esta ruta hay {sites.length} ubicaciones aproximadas y{" "}
        {review.length} registros sin marcador. Al acercarte aparecen
        compuertas, marcos partidores y otras obras.
      </p>
      <p>
        Los rombos usan los campos de coordenadas de la ficha. La geometría del
        servicio difiere. El código sugiere una relación con el canal y no
        acredita operación.
      </p>
      <input
        type="search"
        aria-label="Buscar obra de la ruta"
        placeholder="Obra, canal o código CNR"
        value={query}
        onChange={(e) => {
          search(e.target.value);
          limit(10);
        }}
      />
      <label className="unlocated">
        <input
          type="checkbox"
          checked={showIssues}
          onChange={() => {
            toggle(!showIssues);
            limit(10);
          }}
        />{" "}
        Solo registros sin marcador
      </label>
      <small>Resultados · {matches.length}</small>
      <div className="workList">
        {matches.slice(0, count).map((w) => (
          <button key={w.layer + "-" + w.code} onClick={() => locate(w)}>
            {workLabel(w)}
          </button>
        ))}
        {matches.length > count && (
          <button onClick={() => limit(count + 10)}>Ver más obras</button>
        )}
      </div>
    </details>
  );
}
export function BranchView(
  props: MapProps & {
    verdict: Verdict;
    date: string;
    reach: Reach;
  },
) {
  const { layer, basin } = props;
  const count = basin.canals.filter((c) => layer.branch.trace[c.id]).length;
  return (
    <div className="branchView">
      <h3>
        {count} {count === 1 ? "canal" : "canales"} en la ruta
      </h3>
      <p>
        Se cuentan los canales de la ruta posible desde el tramo elegido. Para
        vincular áreas necesitas un registro de riego vigente.
      </p>
      <NetworkView {...props} />
      <ServiceList {...props} />
      <Breakdown layer={layer} basin={basin} />
      <WorkList {...props} />
    </div>
  );
}
function Notes({ work }: { work: Work }) {
  if (!work.flags.length)
    return (
      <p>
        Ubicación aproximada a partir de los atributos PSAD56. Falta
        verificación en terreno.
      </p>
    );
  return (
    <p>
      Sin marcador.{" "}
      {work.flags.includes("name") &&
        "El nombre difiere del inventario de canales. "}
      {work.flags.includes("distance") &&
        "La ubicación está a más de 100 m del trazado."}
    </p>
  );
}
export function WorkInfo({
  work,
  layer,
  basin,
  trace,
}: {
  work: Work;
  layer: Irrigation;
  basin: Basin;
  trace: (id: string) => void;
}) {
  const canal = basin.canals.find((c) => c.id === work.canal)!;
  const source = layer.inventory!.worksSource + "/" + work.layer;
  return (
    <section aria-live="polite" className="workInfo">
      <h2>
        {work.kind} · {work.name}
      </h2>
      <a href={source} target="_blank" rel="noreferrer">
        CNR · Capa {work.layer} · {work.code}
      </a>
      <strong>Coordenadas en revisión</strong>
      <Notes work={work} />
      <p>
        Las dos ubicaciones de la ficha difieren en{" "}
        {work.disagreement.toLocaleString("es-CL")} m. Estado operativo
        desconocido.
      </p>
      <details>
        <summary>Ver ambas referencias</summary>
        <p>UTM 19S · Este, norte en metros.</p>
        <p>
          Campos PSAD56 · EPSG:24879
          <br />
          {work.psad56.join(", ")}
        </p>
        <p>
          Geometría del servicio · EPSG:32719
          <br />
          {work.geometry.join(", ")}
        </p>
        <p>
          Distancia desde los campos convertidos al trazado de {canal.name} ·{" "}
          {work.offset.toLocaleString("es-CL")} m.
        </p>
      </details>
      <button className="compare" onClick={() => trace(work.canal)}>
        Explorar origen posible · {canal.name}
      </button>
    </section>
  );
}

function Breakdown({ layer, basin }: Pick<MapProps, "layer" | "basin">) {
  const { channels, total, gates } = summarize(layer.branch, basin.canals);
  return (
    <details>
      <summary>Desglose por canal</summary>
      <p>
        Las obras incluyen las compuertas y las fichas sin marcador. Cada área
        se cuenta una vez por canal con registro local vigente. Un cero indica
        falta de registros en esta consulta.
      </p>
      <div className="channelCounts">
        <table className="measurements">
          <caption>
            {total} obras · {gates} compuertas
          </caption>
          <thead>
            <tr>
              <th>Canal</th>
              <th>Obras</th>
              <th>
                <abbr title="Compuertas">Comp.</abbr>
              </th>
              <th>Áreas</th>
            </tr>
          </thead>
          <tbody>
            {channels.map((c) => (
              <tr key={c.id}>
                <th scope="row">
                  {c.name}
                  {c.pending > 0 && <small>{c.pending} sin marcador</small>}
                </th>
                <td>{c.works}</td>
                <td>{c.gates}</td>
                <td>{c.areas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
