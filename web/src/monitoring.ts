import type { Reach } from "./model";
export type Station = {
  name: string;
  canal: string | null;
  samples: { time: string; page: number; values: Record<string, string> }[];
};
export type Monitoring = {
  source: string;
  date: string;
  issued: string;
  sha256: string;
  units: Record<string, string>;
  stations: Record<string, Station>;
  comparison: Record<string, { p50: string; MAL: string; LAG: string }>;
  cessation: { canal: string; date: string; issued: string; source: string };
};
export const order =
  "https://dga.mop.gob.cl/dga-ordena-el-cierre-de-bocatomas-del-rio-san-francisco-y-de-cauces-canales-o-sistemas-que-reciben-sus-aportes/";

export function byDocument(record: Monitoring, date: string) {
  return {
    cessation: date >= record.cessation.issued,
    samples: date >= record.issued,
  };
}
function through(items: Reach[], id: string, control: string) {
  const seen = new Set<string>();
  let current: string | null | undefined = id;
  const parents = new Map(items.map((item) => [item.id, item.parent]));
  while (current && !seen.has(current)) {
    if (current === control) return true;
    seen.add(current);
    current = parents.get(current);
  }
  return false;
}
export function stationCode(record: Monitoring, id: string) {
  return Object.keys(record.stations).find(
    (code) => record.stations[code].canal === id,
  );
}
export function evidence(
  record: Monitoring,
  items: Reach[],
  id: string,
  date: string,
) {
  const reported =
    byDocument(record, date).cessation &&
    through(items, id, record.cessation.canal);
  return {
    cessation: reported ? record.cessation : undefined,
    code: date === record.date ? stationCode(record, id) : undefined,
  };
}
export function display(value: string) {
  return value.replace(".", ",").replace("-", "−");
}

export function selection(
  record: Monitoring,
  items: Reach[],
  id: string,
  date: string,
) {
  const value = evidence(record, items, id, date);
  if (!value.code) return value;
  const { units, issued, source, sha256 } = record;
  return {
    ...value,
    station: record.stations[value.code],
    units,
    issued,
    source,
    sha256,
    match: "name only",
  };
}
export function inventory(record: Monitoring, items: Reach[], date: string) {
  const cutoff = byDocument(record, date);
  return items.map(
    ({ id, name, parent, supply, source, origin, gapMeters }) => {
      const { code, cessation } = evidence(record, items, id, date);
      return {
        id,
        name,
        parent,
        supply,
        source,
        origin,
        gapMeters,
        station: code ?? null,
        documentInCutoff: code ? cutoff.samples : null,
        reportedStopAt: cessation?.canal ?? null,
        operation: "unknown",
      };
    },
  );
}
export function sampled(record: Monitoring, date: string) {
  const matches = new Set<string>();
  if (date === record.date) {
    for (const site of Object.values(record.stations))
      if (site.canal) matches.add(site.canal);
  }
  return matches;
}
