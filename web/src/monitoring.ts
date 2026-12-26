import type { Reach } from "./model";
type Visit = {
  report: number;
  source: string;
  sha256: string;
  page: number;
  time: string;
};
export type Station = {
  name: string;
  canal: string | null;
  samples: (Visit & {
    review?: { parameter: "CE"; page: number };
    values: Partial<Record<string, string>>;
  })[];
  dry?: Visit;
};
export type Survey = {
  date: string;
  issued: string;
  published?: string;
  stations: Record<string, Station>;
};
export type Monitoring = Survey & {
  source: string;
  sha256: string;
  units: Record<string, string>;
  followups: Survey[];
  comparison: Record<string, { p50: string; MAL: string; LAG: string }>;
  cessation: { canal: string; date: string; issued: string; source: string };
};
export const order =
  "https://dga.mop.gob.cl/dga-ordena-el-cierre-de-bocatomas-del-rio-san-francisco-y-de-cauces-canales-o-sistemas-que-reciben-sus-aportes/";

export function surveyOn(record: Monitoring, date: string): Survey | undefined {
  return [record, ...record.followups].find((day) => day.date === date);
}

export function closestSurvey(record: Monitoring, date: string): Survey {
  return record.followups.filter((day) => day.date <= date).at(-1) ?? record;
}

export function byDocument(record: Monitoring, date: string, cutoff = date) {
  return {
    cessation: cutoff >= record.cessation.issued,
    samples: cutoff >= (surveyOn(record, date) ?? record).issued,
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
export function stationCode(record: Survey, id: string) {
  return Object.keys(record.stations).find(
    (code) => record.stations[code].canal === id,
  );
}
export function sampledCode(record: Monitoring, id: string, date: string) {
  const day = surveyOn(record, date);
  if (!day) return;
  const code = stationCode(day, id);
  if (code && day.stations[code].samples.length) return code;
}
export function evidence(
  record: Monitoring,
  items: Reach[],
  id: string,
  date: string,
  cutoff = date,
) {
  const reported =
    cutoff >= record.cessation.issued &&
    through(items, id, record.cessation.canal);
  return {
    cessation: reported ? record.cessation : undefined,
    code: sampledCode(record, id, date),
  };
}
export function display(value?: string) {
  if (value === undefined) return "Sin dato";
  return value.replace(".", ",").replace("-", "−");
}

export function selection(
  record: Monitoring,
  items: Reach[],
  id: string,
  date: string,
) {
  const value = evidence(record, items, id, date);
  const day = surveyOn(record, date);
  if (!value.code || !day) return value;
  return {
    ...value,
    ...(day === record && { source: record.source, sha256: record.sha256 }),
    station: day.stations[value.code],
    units: record.units,
    issued: day.issued,
    published: day.published,
    date: day.date,
    match: "name only",
  };
}
export function inventory(
  record: Monitoring,
  items: Reach[],
  date: string,
  cutoff = date,
) {
  const included = byDocument(record, date, cutoff).samples;
  return items.map(
    ({ id, name, parent, supply, source, origin, gapMeters }) => {
      const { code, cessation } = evidence(record, items, id, date, cutoff);
      return {
        id,
        name,
        parent,
        supply,
        source,
        origin,
        gapMeters,
        station: code ?? null,
        documentInCutoff: code ? included : null,
        reportedStopAt: cessation?.canal ?? null,
        operation: "unknown",
      };
    },
  );
}
export function sampled(record: Monitoring, date: string) {
  const matches = new Set<string>();
  const day = surveyOn(record, date);
  if (!day) return matches;
  for (const site of Object.values(day.stations))
    if (site.canal && site.samples.length) matches.add(site.canal);
  return matches;
}
