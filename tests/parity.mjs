import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import init, { run } from "../web/src/wasm/mapocho.js";
await init({ module_or_path: readFileSync("web/src/wasm/mapocho_bg.wasm") });
for (const input of [
  "trace",
  "gate",
  "pulse",
  "transport",
  "routing",
  "journey",
  "paths",
  "quality",
  "baseline",
]) {
  const request = readFileSync("fixtures/" + input + ".json", "utf8");
  const native = execFileSync("target/debug/mapocho", {
    input: request,
    encoding: "utf8",
  });
  assert.deepEqual(JSON.parse(native), JSON.parse(run(request)));
  console.log(input, "native and WASM agree");
}
