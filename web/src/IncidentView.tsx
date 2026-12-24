import { useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { Terrain } from "./terrain";
import { route } from "./model";
import { useRequest } from "./session";
import { Export } from "./Panels";
import {
  clock,
  elapsed,
  delegation,
  firstDayClosure,
  episodes,
  operations,
  profile,
  registration,
  comparison,
  chronology,
  ciren,
  inspection,
  resolution,
  senate,
  type Episode,
  type Profile,
} from "./incident";
import { JourneyMap, km, type Frame } from "./JourneyMap";
import "./incident.css";
import { MercedesView } from "./MercedesView";

type Source = typeof chronology;
function Cite({ source }: { source: Source }) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.name} ↗
    </a>
  );
}
type Setting = { low: string; high: string; area: string; flow: boolean };
function initialRates(): Setting {
  return { low: "0.8", high: "1", area: "", flow: false };
}
function sector(meters: number, s: Setting) {
  if (s.flow)
    return {
      meters,
      q_min: Number(s.low),
      q_max: Number(s.high),
      area: Number(s.area),
    };
  return { meters, slow: Number(s.low), fast: Number(s.high) };
}
type Controls = { rates: Setting[]; lag: string };
type Editor = {
  path: Profile;
  settings: Controls;
  update: (value: Controls) => void;
};
function Parameters({ path, settings, update }: Editor) {
  const { rates, lag } = settings;
  function edit(index: number, change: Partial<Setting>) {
    update({
      lag,
      rates: rates.map((r, i) => (i === index ? { ...r, ...change } : r)),
    });
  }
  return (
    <div className="journeySettings">
      <p>
        El recorrido parte en la unión del Dolores y el San Francisco. Ajusta la
        demora desde la descarga hasta ese punto.
      </p>
      <label>
        Demora inicial en minutos
        <input
          type="number"
          min="0"
          max="10080"
          value={lag}
          onChange={(e) => update({ rates, lag: e.target.value })}
        />
      </label>
      <p>
        El ejemplo usa 0,8 a 1 m/s en todos los tramos. Son supuestos sin
        calibrar. Si tienes aforos, elige Q/A e ingresa el caudal del río en
        m³/s y el área mojada en m². La velocidad media es Q/A.
      </p>
      {path.stops.map((s, i) => {
        const r = rates[i];
        return (
          <fieldset key={s.name}>
            <legend>
              {i + 1}. Hasta {s.name} · {km(s.meters)}
            </legend>
            <label>
              Dato
              <select
                aria-label={"Método " + (i + 1)}
                value={r.flow ? "flow" : "speed"}
                onChange={(e) =>
                  edit(i, {
                    flow: e.target.value === "flow",
                    low: "",
                    high: "",
                    area: "",
                  })
                }
              >
                <option value="speed">m/s</option>
                <option value="flow">Q/A</option>
              </select>
            </label>
            <label>
              Mín.
              <input
                type="number"
                step="any"
                aria-label={"Mínimo " + (i + 1)}
                value={r.low}
                onChange={(e) => edit(i, { low: e.target.value })}
              />
            </label>
            <label>
              Máx.
              <input
                type="number"
                step="any"
                aria-label={"Máximo " + (i + 1)}
                value={r.high}
                onChange={(e) => edit(i, { high: e.target.value })}
              />
            </label>
            {r.flow && (
              <label>
                Área
                <input
                  type="number"
                  step="any"
                  aria-label={"Área " + (i + 1)}
                  value={r.area}
                  onChange={(e) => edit(i, { area: e.target.value })}
                />
              </label>
            )}
          </fieldset>
        );
      })}
      <button onClick={() => update(defaults(path))}>
        <RotateCcw />
        Restablecer supuestos
      </button>
    </div>
  );
}
type Snapshot = { episode: Episode; at: number };
function Comparison({
  episode,
  frame,
  path,
}: {
  episode: Episode;
  frame?: Frame;
  path: Profile;
}) {
  if (!frame) return null;
  return (
    <section className="journeyEvidence">
      <b>Paso estimado por el río</b>
      {path.stops.map((s, i) => {
        if (!s.intake) return null;
        const op = operations.find((o) => o.intake === s.intake);
        if (!op) return null;
        const range = frame.stops[i];
        return (
          <p key={s.name}>
            <b>{s.name}</b> · <span>{comparison(op, episode, range)}</span>
            <br />
            {clock(episode, range[0])} a {clock(episode, range[1])}
          </p>
        );
      })}
      <small>
        Se compara el cese con el paso por el río. La coincidencia no demuestra
        que el agua haya entrado al canal.
      </small>
    </section>
  );
}
function Closures({
  episode,
  at,
  frame,
  path,
}: Snapshot & { frame?: Frame; path: Profile }) {
  return (
    <div className="journeyLog">
      <p>
        La SMA registró cuatro ceses de captación el <b>25 nov 2026</b>. Toca
        una hora en el mapa para ir a ese momento.{" "}
        <Cite source={inspection(91)} />
      </p>
      {operations.map((o) => (
        <div key={o.name} className="logRow">
          <b>{o.name}</b>
          <b>{o.time ?? "19 dic"}</b>
          <small>{registration(o, episode, at)}</small>
        </div>
      ))}
      <Comparison episode={episode} frame={frame} path={path} />
      <p>
        El Bollo se cerró en la planta San Enrique. Los cuadrados corresponden
        al inventario de canales. El relleno indica que ya pasó el horario
        registrado o, si falta la hora, que terminó ese día. Los horarios de las
        tres plantas se muestran sin asignarles coordenadas.{" "}
        <Cite source={ciren} />
      </p>
      <p>
        <b>Las Mercedes</b> dejó de captar el 19 dic según la prensa. Falta la
        hora de la maniobra. <Cite source={operations[4].source} />
      </p>
      <p>
        <b>Orden preventiva del 19 dic.</b> La DGA dispuso el cierre desde la
        notificación. Se reportaron 19 bocatomas de riego en conjunto. Falta la
        nómina con horarios individuales y reaperturas.{" "}
        <Cite source={resolution} /> <Cite source={delegation} />{" "}
        <Cite source={senate} />
      </p>
      <p>
        Un cese histórico no determina el estado actual. El cálculo sigue por el
        río y no asigna flujo a canales o predios.
      </p>
    </div>
  );
}
function Evidence({ episode }: { episode: Episode }) {
  return (
    <div className="journeyEvidence">
      <b>
        {clock(episode, 0)} → {clock(episode, elapsed(episode))}
      </b>
      <p>{episode.note}</p>
      {episode.sources.map((s) => (
        <Cite key={s.url} source={s} />
      ))}
    </div>
  );
}
type TableProps = Snapshot & {
  path: Profile;
  frame: Frame;
  focus: (i: number) => void;
  selected: number;
};
function Windows({ path, frame, episode, at, focus, selected }: TableProps) {
  return (
    <>
      <p>
        Hora de paso por el río con las velocidades elegidas. Toca un destino
        para ir al inicio de su ventana.
      </p>
      {path.stops.map((s, i) => {
        const [early, late] = frame.stops[i];
        return (
          <button
            className="journeyStop"
            key={s.name}
            aria-pressed={i === selected}
            onClick={() => focus(i)}
          >
            <span>
              {s.name} <small>{km(s.distance)}</small>
            </span>
            <small>
              {clock(episode, early)} a {clock(episode, late)}
            </small>
            {at >= early && at <= late && <b>En ventana</b>}
          </button>
        );
      })}
      <p>
        Distancias desde la confluencia Dolores–San Francisco. El cálculo
        arranca ahí con la demora elegida. La planta es una referencia. El
        ingreso exacto al cauce sigue en revisión.
      </p>
      <p>
        El 25 nov la SMA observó cambios en San Enrique unas 8 a 10 horas
        después del incidente. Ese antecedente no valida velocidades aguas
        abajo. <Cite source={inspection(107)} />
      </p>
      <p>
        Quedan fuera del cálculo Los Piches (3 dic, derrame en suelo) y
        Valenzuela (11 dic, sin horario completo).{" "}
        <Cite source={inspection(25)} /> <Cite source={chronology} />
      </p>
    </>
  );
}
function defaults(path: Profile): Controls {
  return { rates: path.stops.map(initialRates), lag: "0" };
}
function useJourney(
  path: Profile,
  episode: Episode,
  settings: Controls,
  at: number,
) {
  const input = {
    kind: "journey",
    duration_min: elapsed(episode),
    lag_min: parseFloat(settings.lag),
    at_min: at,
    sectors: path.stops.map((s, i) => sector(s.meters, settings.rates[i])),
  };
  const { result, error } = useRequest<Frame>({
    kind: "journey",
    scenario: input,
  });
  const [prior, hold] = useState<{
    frame: Frame;
    settings: Controls;
    episode: Episode;
    at: number;
  }>();
  useEffect(() => {
    if (result) hold({ frame: result, settings, episode, at });
  }, [result, settings, episode, at]);
  const cached =
    prior?.settings === settings && prior.episode === episode
      ? prior
      : undefined;
  const ready = result ? { frame: result, at } : cached;
  return { input, error, ready: error ? undefined : ready };
}
function caption(frame: Frame, at: number, lag: number) {
  if (frame.span) return km(frame.span[0]) + " – " + km(frame.span[1]);
  return at < lag ? "Antes del tramo" : "Pasó la desembocadura";
}
function useClock(end: number) {
  const [at, move] = useState(0);
  const [playing, play] = useState(false);
  function seek(time: number) {
    play(false);
    move(time);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => move((t) => Math.min(end, t + Math.max(1, Math.round(end / 350)))),
      65,
    );
    return () => clearInterval(timer);
  }, [playing, end]);
  useEffect(() => {
    if (at >= end) play(false);
  }, [at, end]);
  function toggle() {
    if (at >= end) move(0);
    play(!playing);
  }
  return { at, playing, seek, toggle };
}
const tabs = ["Recorrido", "Bocatomas", "Parámetros"] as const;
function Replay({ terrain, path }: { terrain: Terrain; path: Profile }) {
  const [index, change] = useState(0),
    [selected, highlight] = useState(-1);
  const [tab, choose] = useState<(typeof tabs)[number]>("Recorrido");
  const [settings, set] = useState(() => defaults(path));
  const episode = episodes[index];
  const [end, limit] = useState(1);
  const { at, seek, playing, toggle } = useClock(end);
  const { input, error, ready } = useJourney(path, episode, settings, at);
  const frame = ready?.frame;
  const shown = ready?.at ?? at;
  useEffect(() => {
    if (frame) limit(Math.ceil(frame.stops.at(-1)![1]));
  }, [frame]);
  function reset() {
    seek(0);
    highlight(-1);
  }
  function jump(time: string) {
    change(0);
    seek(firstDayClosure(time));
    highlight(-1);
    choose("Bocatomas");
  }
  function focus(i: number) {
    if (!frame) return;
    highlight(i);
    seek(Math.ceil(frame.stops[i][0]));
    choose(path.stops[i].intake ? "Bocatomas" : "Recorrido");
  }
  const manifest = {
    model: "mapocho-journey/1",
    status: "experimental",
    release: terrain.basin.release,
    timezone: "America/Santiago",
    episode,
    operations,
    resolution,
    senate,
    delegation,
    ciren,
    settings,
    origin: path.points[0],
    grid: {
      crs: "EPSG:32719",
      west: terrain.basin.west,
      north: terrain.basin.north,
      step: terrain.basin.step,
    },
    stations: path.stops,
    input: { ...input, at_min: shown },
    result: frame,
  };
  return (
    <div className="incident">
      <div className="journeyStage">
        <strong className="journeyWarning">
          Experimental · Pendiente de validación experta
        </strong>
        <select
          aria-label="Episodio de descarga"
          value={index}
          onChange={(e) => {
            change(Number(e.target.value));
            reset();
          }}
        >
          {episodes.map((item, i) => (
            <option value={i} key={item.start}>
              {clock(item, 0)} · {item.name}
            </option>
          ))}
        </select>
        <JourneyMap
          jump={jump}
          terrain={terrain}
          path={path}
          episode={episode}
          at={shown}
          frame={frame}
          focus={focus}
          selected={selected}
        />
        <div className="journeyClock">
          <button
            className="primary"
            onClick={toggle}
            disabled={!frame}
            aria-label={playing ? "Pausar recorrido" : "Reproducir recorrido"}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <div>
            <div>
              <b>{clock(episode, shown)}</b>
              <strong>{frame && caption(frame, shown, input.lag_min)}</strong>
            </div>
            <input
              type="range"
              aria-label="Minutos desde la descarga"
              min={0}
              max={end}
              value={at}
              onChange={(e) => {
                seek(Number(e.target.value));
                highlight(-1);
              }}
              disabled={!frame}
            />
          </div>
          <button onClick={reset} aria-label="Reiniciar recorrido">
            <RotateCcw />
          </button>
        </div>
        <small>
          Santiago · 2026. Paso posible con velocidades supuestas. No estima
          concentración, exposición ni riesgo.
        </small>
      </div>
      <section className="journeyPanel">
        <div className="journeyTabs">
          {tabs.map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => choose(t)}>
              {t}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert">
            Revisa los parámetros. Velocidades entre 0,05 y 10 m/s, mínimo ≤
            máximo, área positiva y demora entera de 0 a 10.080 minutos.
          </p>
        )}
        <div className="journeyScroll" key={tab}>
          {tab === "Recorrido" && <Evidence episode={episode} />}
          {tab === "Recorrido" && frame && (
            <Windows
              path={path}
              episode={episode}
              at={shown}
              frame={frame}
              focus={focus}
              selected={selected}
            />
          )}
          {tab === "Bocatomas" && (
            <Closures episode={episode} at={shown} frame={frame} path={path} />
          )}
          {tab === "Parámetros" && (
            <Parameters
              path={path}
              settings={settings}
              update={(s) => {
                set(s);
                reset();
              }}
            />
          )}
          {frame && <Export data={manifest} />}
          <p>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap
            </a>{" "}
            <a
              href="https://registry.opendata.aws/terrain-tiles/"
              target="_blank"
              rel="noreferrer"
            >
              Terrain Tiles
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
export function Incident({ terrain }: { terrain: Terrain }) {
  const { basin } = terrain;
  const path = useMemo(() => profile(route(basin.rivers), basin.step), [basin]);
  const [canals, setCanals] = useState(false);
  if (!path)
    return (
      <p role="alert">
        El trazado no coincide con los puntos de referencia de esta versión.
      </p>
    );
  return (
    <>
      <button className="mercedesSwitch" onClick={() => setCanals(!canals)}>
        {canals ? "Volver al río" : "Explorar Las Mercedes"}
      </button>
      {canals ? (
        <MercedesView terrain={terrain} />
      ) : (
        <Replay terrain={terrain} path={path} />
      )}
    </>
  );
}
