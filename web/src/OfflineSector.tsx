import { useEffect, useState } from "react";
import { visibleTiles, type Basin, type Point } from "./model";

type FileList = Record<string, { bytes: number }>;
interface Snapshot {
  network: string;
  build: string;
  core: FileList;
  tiles: FileList;
}
interface Sector {
  base: number;
  paths: string[];
  missing: string[];
  bytes: number;
}
const size = (bytes: number) =>
  (bytes / 1048576).toLocaleString("es-CL", { maximumFractionDigits: 2 }) +
  " MiB";

async function readSnapshot(release: string) {
  const response = await fetch("./snapshot.json");
  const snapshot: Snapshot = await response.json();
  if (snapshot.network !== release) throw Error("Network mismatch");
  return snapshot;
}

async function inventory(snapshot: Snapshot, paths: string[]): Promise<Sector> {
  const root = new URL("./", location.href).href;
  const cacheName = "mapocho-" + root + "-" + snapshot.build;
  if (!(await caches.has(cacheName))) throw Error("Missing release");
  const cache = await caches.open(cacheName);
  const stored = new Set((await cache.keys()).map((request) => request.url));
  const core = Object.keys(snapshot.core);
  if (![...core, "snapshot.json"].every((path) => stored.has(root + path)))
    throw Error("Missing files");
  const missing = paths.filter((path) => !stored.has(root + path));
  return {
    base: core.reduce((sum, p) => sum + snapshot.core[p].bytes, 0),
    paths,
    missing,
    bytes: missing.reduce((sum, p) => sum + snapshot.tiles[p].bytes, 0),
  };
}

async function loadSector(basin: Basin, center: Point) {
  if (!navigator.serviceWorker.controller) throw Error("No active worker");
  const snapshot = await readSnapshot(basin.release);
  const index = basin.context;
  const paths = index
    ? visibleTiles(index, center, index.size).map(
        (key) => "data/tiles/" + key + ".json",
      )
    : [];
  return inventory(snapshot, paths);
}

function SaveSector({
  sector,
  busy,
  save,
}: {
  sector: Sector;
  busy: boolean;
  save: () => void;
}) {
  if (!sector.paths.length) return <p>Sin detalle de calles en este sector.</p>;
  if (!sector.missing.length)
    return (
      <p role="status">
        Sector guardado · {sector.paths.length} archivos de detalle
      </p>
    );
  return (
    <>
      <p>
        Alrededor del centro del mapa faltan {sector.missing.length} de{" "}
        {sector.paths.length} archivos de calles y edificios (
        {size(sector.bytes)}).
      </p>
      <button className="primary" disabled={busy} onClick={save}>
        {busy ? "Guardando…" : "Guardar sector"}
      </button>
    </>
  );
}

export function OfflineSector({
  basin,
  center,
}: {
  basin: Basin;
  center: Point;
}) {
  const [sector, set] = useState<Sector>();
  const [busy, wait] = useState(false);
  const [notice, notify] = useState("Verificando archivos…");
  const [x, y] = center;
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) {
      notify("El navegador no admite el guardado local.");
      return;
    }
    let active = true;
    function refresh() {
      loadSector(basin, [x, y])
        .then((value) => {
          if (active) {
            set(value);
            notify("");
          }
        })
        .catch(() => {
          if (active) {
            set(undefined);
            notify(
              "Mapa sin verificar. Conéctate y vuelve a abrir esta ventana.",
            );
          }
        });
    }
    worker.addEventListener("controllerchange", refresh);
    refresh();
    return () => {
      active = false;
      worker.removeEventListener("controllerchange", refresh);
    };
  }, [basin, x, y]);
  async function save() {
    if (!sector) return;
    wait(true);
    notify("");
    try {
      await Promise.allSettled(
        sector.missing.map((path) =>
          fetch("./" + path).then((res) => res.arrayBuffer()),
        ),
      );
      const current = await loadSector(basin, [x, y]);
      set(current);
      if (current.missing.length)
        notify(
          "Descarga incompleta. Revisa la conexión y el espacio disponible. Puedes volver a intentarlo.",
        );
    } catch {
      set(undefined);
      notify("No se pudo verificar la copia local.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="sector" aria-label="Uso sin conexión">
      <strong>Uso sin conexión</strong>
      {sector && (
        <>
          <p>Mapa base guardado · {size(sector.base)}</p>
          <SaveSector sector={sector} busy={busy} save={save} />
          <small>
            El navegador puede liberar espacio. Al cambiar de versión, vuelve a
            guardar el sector. Los informes externos requieren conexión.
          </small>
          <a href="./snapshot.json" download>
            Inventario de archivos
          </a>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
