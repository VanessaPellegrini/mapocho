import { useState } from "react";
import input from "../../fixtures/transport.json";
import { useRequest } from "./session";
interface Cell {
  water: number;
  bed: number;
  biota: number;
  aquifer: number;
}
interface Balance {
  cells: Cell[];
  river_kg: number;
  canal_kg: number;
  residual_kg: number;
}
const labels = {
  water: "Masa en el agua",
  bed: "Masa en el lecho",
  biota: "Masa en la biota",
  aquifer: "Masa transferida al subsuelo",
};
function kg(value: number) {
  return value.toLocaleString("es-CL", { maximumFractionDigits: 5 }) + " kg";
}
export function Experiment() {
  const [steps, setSteps] = useState(input.steps),
    [diversion, setDivert] = useState(input.diversion);
  const [velocity, setVelocity] = useState(input.velocity);
  const scenario = { ...input, steps, diversion, velocity };
  const { result, error } = useRequest<Balance>(scenario);
  return (
    <>
      <p>
        Una descarga inicial de 10 kg recorre 12 celdas de 100 m. Al final, una
        fracción sale por el canal. El resto sigue por el río. Los intercambios
        son ilustrativos.
      </p>
      <label>
        Tiempo · {steps * 30} s
        <input
          type="range"
          max={120}
          min={0}
          value={steps}
          onChange={(e) => setSteps(+e.target.value)}
        />
      </label>
      <label>
        Velocidad · {velocity} m/s
        <input
          type="range"
          max={3}
          min={0}
          step={0.1}
          value={velocity}
          onChange={(e) => setVelocity(+e.target.value)}
        />
      </label>
      <label>
        Desvío al canal · {Math.round(diversion * 100)} %
        <input
          type="range"
          max={1}
          min={0}
          step={0.05}
          value={diversion}
          onChange={(e) => setDivert(+e.target.value)}
        />
      </label>
      {error && <p role="alert">Parámetros fuera del rango estable.</p>}
      {result && (
        <div className="ledger">
          {Object.entries(labels).map(([key, label]) => (
            <div className="line" key={key}>
              <span>{label}</span>
              <b>
                {kg(
                  result.cells.reduce(
                    (sum, c) => sum + c[key as keyof Cell],
                    0,
                  ),
                )}
              </b>
            </div>
          ))}
          <div className="line">
            <span>Salida por el río</span>
            <b>{kg(result.river_kg)}</b>
          </div>
          <div className="line">
            <span>Salida por el canal</span>
            <b>{kg(result.canal_kg)}</b>
          </div>
          <div className="line">
            <span>Residuo numérico</span>
            <b>{result.residual_kg.toExponential(2)} kg</b>
          </div>
        </div>
      )}
      <a
        download="experimento.json"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(scenario))
        }
      >
        Descargar parámetros para el CLI
      </a>
    </>
  );
}
