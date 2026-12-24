import type { Point, Reach } from "./model";
import type { Report, Step } from "./Paths";

export const mercedesRoot = "05753010001100000000000";

export type BranchRoute = { canal: Reach; step: Step };
export function routes(canals: Reach[], report: Report) {
  if (report.truncated || report.cycles) return null;
  const inventory = new Map(canals.map((c) => [c.id, c]));
  const paths = report.steps.filter(
    (s) => s.path[0] === "mapocho" && s.path[1] === mercedesRoot,
  );
  const rows: BranchRoute[] = [];
  for (const step of paths) {
    const canal = inventory.get(step.path[step.path.length - 1]);
    if (!canal) return null;
    rows.push({ canal, step });
  }
  return rows.length ? rows : null;
}

// The coordinate order of a CNR part need not follow the water.
export function extent(canal: Reach, [x, y]: Point, step: number) {
  let farthest: { point: Point; meters: number } | null = null;
  for (const point of canal.lines.flat()) {
    const meters = step * Math.hypot(point[0] - x, point[1] - y);
    if (!farthest || meters > farthest.meters) farthest = { point, meters };
  }
  return farthest;
}

const copper = new Map([
  ["2026-12-04", { copper: "5,65", page: 8 }],
  ["2026-12-20", { copper: "5,92", page: 8 }],
]);
export function intakeRecord(date: string) {
  return copper.get(date);
}

// Logbook links are in path order, starting at the Mapocho intake.
export function blockedEntrance(report: Report) {
  if (report.truncated || report.cycles) return undefined;
  const blocked = report.steps.find(
    (step) =>
      step.intervals.length > 0 &&
      step.intervals.every(([, , state]) => state === "closed"),
  );
  return blocked?.link;
}
