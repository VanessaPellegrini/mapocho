import { Incident } from "./IncidentView";
import { SampleBar, SampleList } from "./Samples";
import { dayNote } from "./Playback";
import { OfflineSector } from "./OfflineSector";
import { inventory } from "./monitoring";
import { MonitoringView } from "./MonitoringView";
import { CommunityPanel } from "./CommunityPanel";
import {
  Legend,
  IrrigationView,
  useIrrigation,
  useBranch,
} from "./IrrigationView";
import { Tour } from "./Tour";
import { createRoot } from "react-dom/client";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  FlaskConical,
  FileText,
  Share2,
  MessageSquarePlus,
  ChevronDown,
  Microscope,
  ArrowRight,
  Route,
  Info,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { BasinMap, overview } from "./Map";
import {
  Export,
  Dialog,
  Finder,
  Lab,
  Reports,
  Sharing,
  Detail,
  Timeline,
} from "./Panels";
import { sampleHistory, bounds, type Basin, type Trace } from "./model";
import { engine, restore, share, useRequest } from "./session";
import type { Terrain } from "./terrain";
const root = createRoot(document.getElementById("root")!);
const showCommunity = import.meta.env.VITE_SHOW_COMMUNITY === "true";
const titles = {
  incident: "Los Bronces · Recorrido y cierres",
  search: "Buscar tramo",
  lab: "Laboratorio",
  reports: "Informes DGA",
  share: "Compartir vista",
  community: "Aportes",
  about: "Acerca del mapa",
  monitoring: "Muestras de canales",
  samples: "Muestras de la cuenca",
  tour: "Recorrer la cuenca",
};
type DialogName = keyof typeof titles;
function About({ basin, center }: { basin: Basin; center: [number, number] }) {
  return (
    <>
      <OfflineSector basin={basin} center={center} />
      <p>
        La red muestra cómo se conectan los cauces desde el estero Dolores y el
        San Francisco hasta el Pacífico. La selección azul indica el tramo que
        estás explorando.
      </p>
      <p>
        Los canales se relacionan por el origen declarado en el inventario de la
        CNR. No tenemos confirmación de apertura, caudal ni entrega efectiva a
        predios. Los nombres de lugares son referencias aproximadas. Al
        acercarte aparecen calles, edificios, parques y superficies agrícolas de
        OpenStreetMap. No representan límites de servicio ni predios expuestos.
      </p>
      <p>
        La serie temporal permite consultar documentos por fecha de emisión y
        mediciones puntuales. El recorrido de los ríos es estático. No
        representa una pluma de contaminación. El vuelo arranca en el vértice
        del Dolores cercano a P2, una de las muestras del 1 de diciembre.
      </p>
      <p>
        El relieve usa una cuadrícula de 200 m, con exageración vertical en 3D.
        Las escalas son aproximadas. La cobertura se limita al recorte
        descargado.
      </p>
      <p>
        Versión {basin.release}
        <br />
        Catálogo DGA · {basin.generated.slice(0, 10)}
      </p>
      <a
        href="https://github.com/VanessaPellegrini/mapocho"
        target="_blank"
        rel="noreferrer"
      >
        Código y metodología
      </a>
    </>
  );
}
function Offline() {
  const [offline, set] = useState(!navigator.onLine);
  useEffect(() => {
    const update = () => set(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? (
    <div className="offline" role="status">
      Sin conexión · Datos guardados
    </div>
  ) : null;
}
function App({ terrain }: { terrain: Terrain }) {
  const { basin } = terrain;
  const [initial] = useState(() => restore(basin));
  const items = useMemo(() => [...basin.rivers, ...basin.canals], [basin]);
  const [play, playing] = useState(false);
  const [tour, fly] = useState(false),
    [street, mark] = useState("");
  const [id, select] = useState(initial.reach);
  const reach = items.find((r) => r.id === id) ?? basin.rivers[2];
  const [up, setUp] = useState(initial.upstream),
    [date, setDate] = useState(initial.date),
    [cam, setCam] = useState(initial.cam);
  const [panel, show] = useState<DialogName | undefined>(() =>
      new URLSearchParams(location.search).get("view") === "los-bronces"
        ? "incident"
        : undefined,
    ),
    [science, toggle] = useState(initial.science),
    [open, expand] = useState(false);
  const water = useIrrigation(expand, initial.irrigation, basin.release);
  const [options, setOptions] = useState(initial.layers);
  const samples = useMemo(
    () => sampleHistory(basin, date, options.samples),
    [basin, date, options.samples],
  );
  const [selectedSamples, selectSamples] = useState<string[]>([]);
  function openSamples(ids: string[] = []) {
    playing(false);
    selectSamples(ids);
    show("samples");
  }
  const { result, error } = useRequest<Trace>({
    kind: "trace",
    start: reach.id,
    upstream: up && !water.enabled,
  });
  const layer = useBranch(water, result, date);
  function pick(next: string) {
    layer.toggle(false);
    fly(false);
    mark("");
    const chosen = items.find((r) => r.id === next);
    if (!chosen) return;
    const b = bounds([chosen]);
    setCam({
      ...cam,
      x: b.x,
      y: b.y,
      k: Math.min(24, 480 / Math.max(1, b.width, b.height)),
      angle: 0,
    });
    select(next);
    show(undefined);
    expand(true);
    document.querySelector("aside")?.scrollTo(0, 0);
  }
  function locateSite([x, y]: [number, number]) {
    const offset = matchMedia("(max-width:780px)").matches ? 0.55 : 0;
    setCam({ ...overview, x, y: y - offset, k: 80, tilt: 0 });
    fly(false);
    mark("");
  }
  function inspectSites() {
    pick("dolores");
    setUp(false);
    setDate(basin.inspection.date);
    locateSite(basin.inspection.sites[2].point);
  }
  function go(stop: string) {
    layer.toggle(false);
    if (stop === "inspection") return inspectSites();
    if (stop === "flight") {
      show(undefined);
      select("dolores");
      setUp(false);
      playing(false);
      fly(true);
    } else if (stop === "all") {
      setCam(overview);
      show(undefined);
    } else pick(stop);
    expand(false);
  }
  return (
    <main data-ready={!!result}>
      <header>
        <div className="brand">
          <img src="./river.svg" width="33" height="33" alt="" />
          Mapocho
        </div>
        <button
          className="finder"
          aria-label="Buscar tramo"
          onClick={() => show("search")}
        >
          <Search />
          <span>Buscar río o canal</span>
        </button>
        <nav>
          <button
            onClick={() => toggle(!science)}
            className="mode"
            aria-label="Modo científico"
            aria-pressed={science}
          >
            <span>{science ? "Científico" : "Ciudadano"}</span> <Microscope />
          </button>
          <button onClick={() => show("reports")} aria-label="Informes DGA">
            <FileText />
            <span>Informes DGA</span>
          </button>
          <button onClick={() => show("lab")} aria-label="Laboratorio">
            <FlaskConical />
            <span>Laboratorio</span>
          </button>
          {showCommunity && (
            <button
              aria-label="Aportes"
              title="Aportes"
              onClick={() => show("community")}
            >
              <MessageSquarePlus />
            </button>
          )}
          <button onClick={() => show("about")} aria-label="Acerca del mapa">
            <Info />
          </button>
          <button
            className="primary"
            onClick={() => show("share")}
            aria-label="Compartir"
          >
            <Share2 />
            <span>Compartir</span>
          </button>
        </nav>
      </header>
      <div className="layout">
        <aside className={open ? "expanded" : ""}>
          <button
            className="grip"
            aria-label="Alternar detalles"
            onClick={() => expand(!open)}
          >
            <ChevronDown />
          </button>
          {initial.stale && (
            <p role="alert">
              Versión solicitada no disponible. Se muestra la vista general
              actual.
            </p>
          )}
          {error && (
            <p role="alert">
              No se pudo calcular el recorrido. Recarga la página para
              reintentar.
            </p>
          )}
          {layer.enabled ? (
            <IrrigationView
              reach={reach}
              layer={layer}
              date={date}
              basin={basin}
              setCam={setCam}
              trace={(id) => {
                setUp(true);
                pick(id);
              }}
            />
          ) : (
            <Detail
              openIrrigation={() => layer.toggle(true)}
              record={basin.monitoring}
              openMonitor={() => show("monitoring")}
              inspection={basin.inspection}
              locate={locateSite}
              setDate={setDate}
              reach={reach}
              items={items}
              date={date}
              up={up}
              setUp={setUp}
              pick={pick}
              scientific={science}
              release={basin.release}
              trace={result ?? {}}
            />
          )}
        </aside>
        <div className="scene">
          <Offline />
          <BasinMap
            samples={samples}
            openSamples={openSamples}
            play={play}
            date={date}
            options={options}
            setOptions={setOptions}
            layer={layer}
            terrain={terrain}
            cam={cam}
            setCam={setCam}
            selected={reach.id}
            pick={pick}
            trace={result ?? {}}
          />
          {tour ? (
            <Tour
              rivers={basin.rivers}
              reference={basin.inspection.sites[2].point}
              setCam={setCam}
              finish={() => {
                fly(false);
                setCam(overview);
              }}
            />
          ) : (
            <>
              <button className="tour" onClick={() => show("tour")}>
                <Route />
                Recorrer la cuenca
              </button>
              <button
                className="incidentLink"
                onClick={() => {
                  playing(false);
                  show("incident");
                }}
              >
                Los Bronces
              </button>
            </>
          )}
          {street && (
            <button className="street" onClick={() => mark("")}>
              {street} · Referencia aproximada ×
            </button>
          )}
          <Legend
            focus={layer.branch.focus}
            enabled={layer.enabled}
            coverage={options.coverage}
            basin={basin}
            date={date}
          />
          <SampleBar
            entries={samples}
            mode={options.samples}
            change={(samples) =>
              setOptions({
                ...options,
                samples,
                coverage: options.coverage && samples === "daily",
              })
            }
            open={() => openSamples()}
            play={play}
            date={date}
            basin={basin}
          />
          <Timeline
            date={date}
            setDate={setDate}
            play={play}
            playing={playing}
            note={dayNote(basin, date)}
          />
        </div>
      </div>
      {panel && (
        <Dialog title={titles[panel]} close={() => show(undefined)}>
          {panel === "incident" && <Incident terrain={terrain} />}
          {panel === "samples" && (
            <SampleList
              basin={basin}
              date={date}
              entries={samples}
              selected={selectedSamples}
              pick={pick}
            />
          )}
          {panel === "search" && (
            <Finder
              unresolved={basin.unresolved}
              items={items}
              pick={pick}
              streets={basin.context?.streets ?? {}}
              locate={([x, y], name) => {
                fly(false);
                mark(name);
                setCam({ ...overview, x, y, k: 40, tilt: 0 });
                show(undefined);
                expand(false);
              }}
            />
          )}
          {showCommunity && panel === "community" && (
            <CommunityPanel
              scope={{ reach: reach.id, date, release: basin.release }}
              items={items}
            />
          )}
          {panel === "lab" && <Lab basin={basin} reach={reach} />}
          {panel === "reports" && <Reports basin={basin} date={date} />}
          {panel === "share" && (
            <Sharing
              url={share(
                basin.release,
                reach.id,
                date,
                up,
                cam,
                science,
                options,
                layer.version,
              )}
            />
          )}
          {panel === "about" && <About basin={basin} center={[cam.x, cam.y]} />}
          {panel === "monitoring" && (
            <MonitoringView
              record={basin.monitoring}
              reach={reach}
              date={date}
              visit={(id, day) => {
                setDate(day);
                setOptions({
                  ...options,
                  channels: true,
                  coverage: true,
                  samples: "daily",
                });
                setUp(false);
                pick(id);
              }}
            >
              {(sampleDate) => (
                <Export
                  data={{
                    release: basin.release,
                    date: sampleDate,
                    documentCutoff: date,
                    monitoring: basin.monitoring,
                    unresolved: basin.unresolved.map(
                      ({ id, name, source, origin }) => ({
                        id,
                        name,
                        source,
                        origin,
                      }),
                    ),
                    coverage: inventory(
                      basin.monitoring,
                      basin.canals,
                      sampleDate,
                      date,
                    ),
                  }}
                />
              )}
            </MonitoringView>
          )}
          {panel === "tour" && (
            <div className="list">
              <button onClick={() => show("monitoring")}>
                Muestras de canales · ACHIPIA
                <ArrowRight />
              </button>
              {[
                ["inspection", "Los Bronces · Inspección SMA"],
                ["flight", "Seguir el cauce hasta el Pacífico"],
                ["all", "Cuenca completa"],
                ["sf", "Cordillera · San Francisco"],
                ["mapocho", "Santiago · Mapocho"],
                ["bajo", "Maipo · camino al Pacífico"],
              ].map(([key, label]) => (
                <button key={key} onClick={() => go(key)}>
                  {label}
                  <ArrowRight />
                </button>
              ))}
            </div>
          )}
        </Dialog>
      )}
    </main>
  );
}
async function load() {
  const [manifest, file] = await Promise.all(
    ["basin.json", "height.bin"].map((key) => fetch("./data/" + key)),
  );
  const basin: Basin = await manifest.json();
  const index = await fetch("./data/context.json")
    .then((r) => r.json())
    .catch(() => undefined);
  if (index?.release === basin.release) basin.context = index;
  const samples = new Int16Array(await file.arrayBuffer());
  if (samples.length !== basin.width * basin.height)
    throw Error("Incomplete release");
  engine.onmessage = ({ data }) => {
    if (data.kind === "error") return failure();
    engine.onmessage = null;
    root.render(<App terrain={{ basin, grid: data.grid }} />);
  };
  engine.onerror = failure;
  engine.postMessage({ seq: 0, kind: "load", basin, samples }, [
    samples.buffer,
  ]);
}
function failure() {
  root.render(
    <div className="status">
      <h1>No se pudo abrir la cuenca</h1>
      <p>Verifica que la instantánea de datos y el motor estén disponibles.</p>
      <button className="primary" onClick={() => location.reload()}>
        Reintentar
      </button>
    </div>,
  );
}
root.render(
  <div className="status" role="status">
    <img src="./river.svg" width="40" alt="" /> Preparando la cuenca…
  </div>,
);
load().catch(failure);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => console.warn("Caché sin conexión no disponible"));
}
