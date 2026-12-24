import { BranchView, WorkInfo } from "./BranchView";
import { order, sampled } from "./monitoring";
import { useState, useRef, useEffect, useMemo } from "react";
import { normalize, type Basin, type Reach, type Trace } from "./model";
import {
  readRecords,
  highlightedAreas,
  branchInventory,
  compatible,
  type Intake,
  supply,
  type Inventory,
  type Area,
  type Feature,
} from "./irrigation";
import { format } from "./session";
import type { Camera } from "./terrain";

export function useIrrigation(
  expand: (value: boolean) => void,
  expected: string | null,
  release: string,
) {
  const [enabled, setEnabled] = useState(!!expected);
  const [requested, request] = useState(expected);
  const [inventory, loaded] = useState<Inventory>();
  const [error, failed] = useState(false);
  const [feature, select] = useState<Feature>();
  const [rows, store] = useState<ReturnType<typeof readRecords>>([]);
  const paths = useRef(new Map<Path2D, Feature>());
  useEffect(() => {
    if (!enabled || inventory) return;
    const controller = new AbortController();
    failed(false);
    fetch("./data/irrigation.json", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(loaded)
      .catch(() => {
        if (!controller.signal.aborted) failed(true);
      });
    return () => controller.abort();
  }, [enabled, inventory]);
  function toggle(on: boolean) {
    request(null);
    select(undefined);
    setEnabled(on);
    if (on) expand(true);
    document.querySelector("aside")?.scrollTo(0, 0);
  }
  function choose(next: Feature) {
    select(next);
    expand(true);
    document.querySelector("aside")?.scrollTo(0, 0);
  }
  const stale = !!inventory && !compatible(inventory, release, requested);
  return {
    stale,
    version: enabled ? (requested ?? inventory?.version) : undefined,
    enabled,
    toggle,
    inventory: stale ? undefined : inventory,
    error,
    feature,
    choose,
    paths,
    rows,
    store,
  };
}
export function useBranch(
  water: ReturnType<typeof useIrrigation>,
  trace: Trace | undefined,
  date: string,
) {
  const { inventory, rows, enabled } = water;
  const current = useMemo(
    () => branchInventory(inventory, rows, enabled && trace ? trace : {}, date),
    [inventory, rows, enabled, trace, date],
  );
  const [selection, highlight] = useState<{
    context: typeof current;
    canals: Reach[];
    areas: Set<number>;
  }>();
  const focus = selection?.context === current ? selection : undefined;
  const branch = useMemo(() => ({ ...current, focus }), [current, focus]);
  function mark(canals?: Reach[]) {
    highlight(
      canals
        ? {
            context: current,
            canals,
            areas: highlightedAreas(current.areas, canals),
          }
        : undefined,
    );
  }
  return { ...water, branch, mark };
}
export type Irrigation = ReturnType<typeof useBranch>;
type Props = {
  reach: Reach;
  layer: Irrigation;
  date: string;
  basin: Basin;
  trace: (canal: string) => void;
  setCam: (camera: Camera) => void;
};
const title = (item: Area | Intake) =>
  "name" in item
    ? item.name + " · " + item.id
    : "Área " + item.id + " · " + item.province;
function Lookup({ layer, setCam }: Pick<Props, "layer" | "setCam">) {
  const [query, search] = useState("");
  const inventory = layer.inventory!;
  const q = normalize(query.trim());
  const matches = q
    ? [...inventory.intakes, ...inventory.zones]
        .filter(
          (item) =>
            item.id === Number(q) ||
            normalize(title(item)).startsWith(q) ||
            ("name" in item && normalize(item.name).includes(q)),
        )
        .slice(0, 8)
    : [];
  function locate(item: Feature) {
    const [x, y] = "point" in item ? item.point : item.parts[0][0][0];
    setCam({ x, y, k: 32, angle: 0, tilt: 0 });
    layer.choose(item);
    search("");
  }
  return (
    <>
      <input
        type="search"
        aria-label="Buscar área o bocatoma"
        placeholder="Nº de área o nombre de bocatoma"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {matches.map((item) => (
        <button key={title(item)} onClick={() => locate(item)}>
          {title(item)}
        </button>
      ))}
      {q && !matches.length && <p>Sin resultados en este recorte.</p>}
    </>
  );
}
const verdict = {
  delivered: "Entrega declarada",
  withheld: "Sin entrega según el registro",
  conflict: "Registros en conflicto",
  unknown: "Entrega sin registro",
};
const kinds = {
  connection: "Conexión",
  delivered: "Entrega",
  withheld: "Sin entrega",
};
function Supply({
  area,
  layer,
  date,
  basin,
  trace,
}: Pick<Props, "layer" | "date" | "basin" | "trace"> & { area: Area }) {
  const routes = supply(layer.rows, area.id, date);
  return (
    <>
      <p>
        {area.hectares.toLocaleString("es-CL", { maximumFractionDigits: 2 })} ha
        informadas · Área de riego, sin deslindes prediales verificados.
      </p>
      {!routes.length && <strong>Sin conexión documentada</strong>}
      {routes.map((r) => (
        <section key={r.canal} className="sample">
          <h3>{basin.canals.find((c) => c.id === r.canal)?.name}</h3>
          <strong>{verdict[r.status]}</strong>
          <p>
            Registros locales sin verificar. Una entrega no demuestra
            exposición.
          </p>
          {r.records.map((item, index) => (
            <p key={index}>
              {kinds[item.kind]} ·{" "}
              <a href={item.source} rel="noreferrer" target="_blank">
                {new URL(item.source).hostname}
              </a>{" "}
              · {item.from} a {item.until}
            </p>
          ))}
          <button className="primary" onClick={() => trace(r.canal)}>
            Rastrear canal aguas arriba
          </button>
        </section>
      ))}
    </>
  );
}
function Records({ layer, basin }: Pick<Props, "layer" | "basin">) {
  const [error, failed] = useState(false);
  const [loading, wait] = useState(false);
  async function load(file: File) {
    wait(true);
    failed(false);
    layer.store([]);
    try {
      if (file.size > 1024 * 1024) throw Error();
      layer.store(
        readRecords(JSON.parse(await file.text()), layer.inventory!, basin),
      );
    } catch {
      failed(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Registros de riego locales</summary>
      <p>Solo en memoria. No incluyas datos personales. JSON hasta 1 MiB.</p>
      <p>
        Red {basin.release}
        <br />
        CIREN {layer.inventory!.version}
      </p>
      <input
        aria-label="Cargar registros locales"
        disabled={loading}
        type="file"
        accept=".json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void load(file);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert">
          Archivo incompatible. Revisa las versiones, fechas, fuentes e
          identificadores.
        </p>
      )}
      {layer.rows.length > 0 && (
        <button onClick={() => layer.store([])}>
          Descartar {layer.rows.length} registros
        </button>
      )}
    </details>
  );
}
function Inspection(props: Props) {
  const { layer, date } = props;
  const { inventory, feature } = layer;
  if (layer.stale)
    return (
      <p role="alert">
        Versión de riego no disponible. Vuelve a los tramos y activa la capa
        para ver la versión actual.
      </p>
    );
  if (layer.error)
    return (
      <p role="alert">
        No se pudo abrir el inventario. Desactiva la capa y vuelve a intentarlo.
      </p>
    );
  if (!inventory) return <p role="status">Cargando inventario…</p>;
  return (
    <>
      <Lookup layer={layer} setCam={props.setCam} />
      <small>
        {format(date)} ·{" "}
        <a href={inventory.source} target="_blank" rel="noreferrer">
          CIREN {inventory.year}
        </a>
      </small>
      {feature ? (
        <Selection {...props} feature={feature} />
      ) : (
        <p>
          Toca una de las {inventory.zones.length.toLocaleString("es-CL")} áreas
          verdes o una de las {inventory.intakes.length} bocatomas cuadradas. La
          capa cubre parte de la Región Metropolitana.
        </p>
      )}
      <p>
        La cercanía a un canal no acredita suministro. El color indica uso de
        riego, sin evaluar contaminación.
      </p>
      {date >= "2026-12-19" && (
        <p>
          <a href={order} rel="noreferrer" target="_blank">
            Orden preventiva de la DGA · 19 dic
          </a>{" "}
          para el San Francisco y sistemas que reciben sus aguas. Falta
          verificar su aplicación en cada bocatoma.
        </p>
      )}
      <BranchView {...props} verdict={verdict} />
      <Records layer={layer} basin={props.basin} />
    </>
  );
}
function Selection({ feature, ...props }: Props & { feature: Feature }) {
  if ("code" in feature) return <WorkInfo work={feature} {...props} />;
  return (
    <div aria-live="polite">
      <h2>{title(feature)}</h2>
      {"point" in feature ? (
        <strong>Operación sin verificar</strong>
      ) : (
        <Supply {...props} area={feature} />
      )}
    </div>
  );
}
export function IrrigationView(props: Props) {
  return (
    <section className="irrigation">
      <button onClick={() => props.layer.toggle(false)}>
        ← Volver a los tramos
      </button>
      <h1>Riego aguas abajo</h1>
      <h2>Desde {props.reach.name}</h2>
      <Inspection {...props} />
    </section>
  );
}

function FilterKey({
  focus,
}: {
  focus: NonNullable<Irrigation["branch"]["focus"]>;
}) {
  const count = focus.canals.length;
  const areas = focus.areas.size;
  return (
    <b role="status" className="filterKey">
      Filtro local · {count} {count === 1 ? "canal" : "canales"} · {areas}{" "}
      {areas === 1 ? "área" : "áreas"}
    </b>
  );
}
export function Legend({
  focus,
  enabled,
  coverage,
  basin,
  date,
}: {
  focus: Irrigation["branch"]["focus"];
  enabled: boolean;
  coverage: boolean;
  basin: Basin;
  date: string;
}) {
  if (enabled)
    return (
      <div className="legend fields">
        <span>Área de riego</span>
        <span>Bocatoma</span>
        <span>Obra CNR</span>
        <a
          target="_blank"
          rel="noreferrer"
          href="https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_DE_RIEGO_CIREN/MapServer"
        >
          CIREN
        </a>
        {focus && <FilterKey focus={focus} />}
      </div>
    );
  if (coverage) {
    const count = sampled(basin.monitoring, date).size;
    return (
      <div className="legend coverage" role="status">
        <span>{count} con muestra</span>
        <span>{basin.canals.length - count} sin muestra</span>
        <small>Por nombre · Canales</small>
      </div>
    );
  }
  return (
    <div className="legend">
      <span>Selección</span>
      <span>Ruta posible</span>
      <span>Otros cauces</span>
    </div>
  );
}
