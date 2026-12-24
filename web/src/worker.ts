import init, { relief, run } from "./wasm/mapocho";
import {
  activity,
  graph,
  scenarioGraph,
  type Basin,
  type Scenario,
} from "./model";
const ready = init();
let links: ReturnType<typeof graph> = [];
let canals: Basin["canals"] = [];
type Task =
  | { seq: number; kind: "journey"; scenario: object }
  | { seq: number; kind: "baseline"; series: object }
  | { seq: number; kind: "routing"; scenario: object }
  | { seq: number; kind: "quality"; records: unknown[] }
  | { seq: number; kind: "paths"; links: unknown[] }
  | { seq: number; kind: "closure"; id: string; start: string }
  | { seq: number; kind: "transport" }
  | { seq: number; kind: "load"; basin: Basin; samples: Int16Array }
  | { seq: number; kind: "trace"; start: string; upstream: boolean }
  | {
      seq: number;
      kind: "lab";
      minute: number;
      scenario: Scenario;
      steps: number;
      courant: number;
    };
function calculate(task: Exclude<Task, { kind: "load" }>) {
  const compute = (query: object) =>
    JSON.parse(run(JSON.stringify(query))) as unknown;
  if (task.kind === "baseline")
    return compute({ ...task.series, kind: "baseline" });
  if (task.kind === "journey")
    return compute({ ...task.scenario, kind: "journey" });
  if (task.kind === "routing")
    return compute({ ...task.scenario, kind: "routing" });
  if (task.kind === "quality") return compute(task);
  if (task.kind === "paths") return compute(task);
  if (task.kind === "trace") return compute({ ...task, links });
  if (task.kind === "closure") {
    const trace = { kind: "trace", start: task.start, upstream: false };
    return {
      before: compute({ ...trace, links }),
      after: compute({
        ...trace,
        links: scenarioGraph(canals, task.id, "closed"),
      }),
    };
  }
  if (task.kind === "transport") {
    const { seq, ...query } = task;
    return compute(query);
  }
  const gate = compute({
    kind: "gate",
    start: task.minute,
    end: task.minute,
    records: activity(task.scenario),
  });
  const mass = compute({
    kind: "pulse",
    steps: task.steps,
    cells: 12,
    courant: task.courant,
  });
  return { gate, mass };
}
self.onmessage = async ({ data }: MessageEvent<Task>) => {
  const { seq, kind } = data;
  try {
    await ready;
    if (data.kind === "load") {
      canals = data.basin.canals;
      links = graph(canals);
      const grid = relief(data.samples, data.basin.width);
      postMessage({ seq, kind, grid }, { transfer: [grid.buffer] });
    } else {
      postMessage({ seq, kind, result: calculate(data) });
    }
  } catch {
    postMessage({ seq, kind: "error" });
  }
};
