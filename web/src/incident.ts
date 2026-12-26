import type { Point } from "./model";

export function inspection(page: number) {
  return {
    name: "SMA · pág. " + page,
    url: "https://snifa.sma.gob.cl/General/Descargar/1104458097#page=" + page,
  };
}
export const chronology = {
  name: "Diario Financiero",
  url: "https://www.df.cl/empresas/mineria/los-bronces-cronologia-de-las-fallas-riesgos-y-posibles-sanciones",
};
export const resolution = {
  name: "DGA · Res. 2425, págs. 2 y 3",
  url: "https://dga.mop.gob.cl/uploads/sites/13/2026/12/Res-ex-2425-1.pdf#page=2",
};
export const senate = {
  name: "Senado · pág. 19",
  url: "https://tramitacion.senado.cl/appsenado/index.php?ac=getDocto&iddocto=27152&mo=tramitacion&tipodoc=docto_comision#page=19",
};
export const ciren = {
  name: "CIREN 2025 · capa 12",
  url: "https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_DE_RIEGO_CIREN/MapServer/12",
};
export const delegation = {
  name: "Delegación RM",
  url: "https://dprmetropolitana.dpr.gob.cl/2026/12/21/delegacion-presidencial-rm-gestiona-emergencia-agricola-regional-por-restriccion-de-riego-en-el-rio-san-francisco/",
};
export const update24 = {
  name: "Gobierno de Chile · 24 dic",
  url: "https://www.gob.cl/noticias/los-bronces-gobierno-presenta-querella-contra-anglo-american-y-o/",
};
export const update25 = {
  name: "Gobierno de Chile · 25 dic",
  url: "https://www.gob.cl/noticias/actualizacion-los-bronces-avanzan-las-medidas-de-seguridad-en-la/",
};
const reports = [
  {
    ...update25,
    issued: "2026-12-25",
    summary:
      "El Gobierno informó escurrimientos menores de remanentes sin nuevas descargas. No autorizó otras reaperturas de bocatomas.",
  },
  {
    ...update24,
    issued: "2026-12-24",
    summary:
      "El Gobierno informó 0,83 mg/L de manganeso en San Enrique sin indicar fecha de toma ni fracción. Salud autorizó reabrir Mallarauco. Falta la hora efectiva.",
  },
];
export function bulletins(date: string) {
  return reports.filter((report) => report.issued <= date);
}

export const episodes = [
  {
    name: "Rebalse de solución PLS",
    start: "2026-11-25T03:40",
    end: "2026-11-25T06:50",
    note: "Rebalse del muro Cut Off. La cámara colectora también rebalsó a las 04:15. A las 06:30 cortaron el aporte y a las 06:50 cesó el rebalse según la cronología del titular.",
    sources: [inspection(42), inspection(40)],
  },
  {
    name: "Planta de neutralización",
    start: "2026-11-27T22:00",
    end: "2026-12-06T20:00",
    note: "Ventana de descargas de solución neutralizada al San Francisco, con caudales variables. El fin corresponde a lo informado para la planta. No supone emisión constante.",
    sources: [inspection(60), inspection(61), inspection(107)],
  },
  {
    name: "Rotura en túnel Dolores",
    start: "2026-12-07T11:15",
    end: "2026-12-07T14:30",
    note: "Se usa el intervalo del balance del titular. La inspección consigna otra versión, de 11:20 a 14:00. La detección puede ser posterior al inicio.",
    sources: [inspection(61), inspection(30)],
  },
  {
    name: "Rebose del clarificador",
    start: "2026-12-08T23:00",
    end: "2026-12-09T11:00",
    note: "Solución neutralizada, unos 50 L/s de descarga. Fin aproximado según el reporte complementario. En terreno se informó control a las 11:34.",
    sources: [inspection(25), inspection(30), inspection(62)],
  },
  {
    name: "Pérez Caldera",
    start: "2026-12-16T18:55",
    end: "2026-12-16T19:22",
    note: "Agua de proceso. Fin calculado con los 27 minutos de duración informados por la empresa. Falta validar el punto de entrada.",
    sources: [chronology],
  },
  {
    name: "Descarga de PLS sin neutralizar",
    start: "2026-12-19T00:15",
    end: "2026-12-20T23:51",
    note: "Fin en disputa. Se usa el cese declarado por la empresa. La SMA informó flujo el 21 dic y remanentes el 23 dic. El 25 dic el Gobierno informó escurrimientos menores sin nuevas descargas. El recorrido omite esos aportes sin horario.",
    sources: [
      delegation,
      update24,
      update25,
      {
        name: "24 Horas · versiones del cese",
        url: "https://www.24horas.cl/actualidad/nacional/anglo-american-desmiente-a-la-sma-sobre-la-fecha-de-termino-descargas",
      },
    ],
  },
];
export type Episode = (typeof episodes)[number];
type Operation = {
  name: string;
  date: string;
  time: string | null;
  intake?: number;
  source: typeof chronology;
};
const november = { date: "2026-11-25", source: inspection(91) };
export const operations: Operation[] = [
  { ...november, name: "San Enrique", time: "14:37" },
  { ...november, name: "Lo Gallo", time: "14:47" },
  { ...november, name: "Vitacura", time: "15:24" },
  { ...november, name: "El Bollo", time: "15:24", intake: 255 },
  {
    name: "Las Mercedes",
    date: "2026-12-19",
    time: null,
    intake: 191,
    source: {
      name: "El Labrador · 21 dic",
      url: "https://diarioellabrador.cl/index.php/2026/12/21/tras-cierre-de-la-bocatoma-del-canal-las-mercedes-gobierno-anuncia-monitoreo-de-aguas-de-riego-y-cultivos/",
    },
  },
];

// All incident dates fall in the same Santiago UTC−03 period.
function minutes(local: string) {
  return Date.parse(local + "-03:00") / 60000;
}
export function elapsed(e: Episode) {
  return minutes(e.end) - minutes(e.start);
}
const format = new Intl.DateTimeFormat("es-CL", {
  timeZone: "America/Santiago",
  day: "numeric",
  month: "short",
});
export function clock(e: Episode, offset: number) {
  const instant = (minutes(e.start) + Math.round(offset)) * 60000;
  return (
    format.format(instant) +
    " · " +
    new Date(instant - 10800000).toISOString().slice(11, 16)
  );
}
export function firstDayClosure(time: string) {
  return minutes("2026-11-25T" + time) - minutes(episodes[0].start);
}
export function registration(op: Operation, e: Episode, offset: number) {
  const now = minutes(e.start) + offset;
  const boundary = minutes(op.date + "T" + (op.time ?? "00:00"));
  if (now < boundary) return "Posterior";
  if (op.time) return "Cese registrado";
  return now < boundary + 1440 ? "Hora desconocida" : "Cese informado";
}

type Landmark = { name: string; vertex: Point; intake?: number; point?: Point };
// Display stations on the reviewed EPSG:32719 grid. CIREN points are distinct from channel vertices.
const landmarks: Landmark[] = [
  { name: "Río Molina", vertex: [740.113, 307.944] },
  {
    name: "El Bollo",
    vertex: [703.277, 302.792],
    intake: 255,
    point: [703.101, 302.7385],
  },
  { name: "Santiago", vertex: [624.12, 342.58] },
  {
    name: "Las Mercedes",
    vertex: [543.271, 383.451],
    intake: 191,
    point: [543.1495, 383.575],
  },
  { name: "Peñaflor", vertex: [502.419, 442.386] },
  { name: "Río Maipo", vertex: [452.837, 501.408] },
  { name: "Melipilla", vertex: [368.107, 499.631] },
  { name: "Pacífico", vertex: [170.832, 454.531] },
];
export function profile(points: Point[], step: number) {
  if (!points.length || step !== 200) return null;
  const chain = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    chain.push(
      chain[i - 1] + step * Math.hypot(points[i][0] - x, points[i][1] - y),
    );
  }
  let last = 0;
  const stops = [];
  for (const mark of landmarks) {
    const [a, b] = mark.vertex;
    const index = points.findIndex(([x, y]) => x === a && y === b);
    if (index <= last) return null;
    stops.push({
      ...mark,
      index,
      meters: chain[index] - chain[last],
      distance: chain[index],
    });
    last = index;
  }
  if (last !== points.length - 1) return null;
  return { points, chain, stops, total: chain[last] };
}
export type Profile = NonNullable<ReturnType<typeof profile>>;
export function position(points: Point[], chain: number[], at: number): Point {
  const end = chain.findIndex((m) => m >= at);
  if (end < 0) return points[points.length - 1];
  if (!end) return points[0];
  const [x, y] = points[end - 1];
  const t = (at - chain[end - 1]) / (chain[end] - chain[end - 1]);
  return [x + (points[end][0] - x) * t, y + (points[end][1] - y) * t];
}

export function comparison(
  op: Operation,
  episode: Episode,
  [first, last]: [number, number],
) {
  const start =
    minutes(op.date + "T" + (op.time ?? "00:00")) - minutes(episode.start);
  if (start > last) return "Cese posterior a la ventana";
  if (op.time === null)
    return start + 1440 <= first
      ? "Cese anterior a la ventana"
      : "El día del cese coincide. Falta la hora.";
  return start < first
    ? "Cese anterior a la ventana"
    : "Cese dentro de la ventana simulada";
}

// Operator self-monitoring as transcribed by the SMA. The report gives
// an individual pH reading only for 14:00 in this set of three samples.
export const caseFile = {
  timezone: "America/Santiago",
  discharge: episodes[0],
  detection: {
    site: "Planta San Enrique",
    hoursAfterStart: [8, 10],
    approximate: true,
    source: inspection(107),
  },
  samples: {
    site: "Planta San Enrique",
    date: november.date,
    unit: "mg/L",
    source: inspection(92),
    rows: [
      { time: "06:00", dissolvedMn: 0.132, ph: null },
      { time: "10:00", dissolvedMn: 0.158, ph: null },
      { time: "14:00", dissolvedMn: 1.824, ph: 4.4 },
    ],
  },
  stops: operations.filter(
    (op): op is Operation & { time: string } =>
      op.date === november.date && op.time !== null,
  ),
} as const;

export const radiusMinutes = 10;
export function stopsNear(offset: number) {
  return caseFile.stops.filter(
    ({ time }) => Math.abs(firstDayClosure(time) - offset) <= radiusMinutes,
  );
}
