import { useState } from "react";
import type { Basin, Reach, Trace } from "./model";
import { waterSource } from "./Supply";
import { useRequest } from "./session";

export function Branch({ basin, reach }: { basin: Basin; reach: Reach }) {
  const defaultCanal =
    basin.canals.find((c) => c.name === "Las Mercedes") ?? basin.canals[0];
  const [id, choose] = useState(reach.parent ? reach.id : defaultCanal.id);
  const selected = basin.canals.find((c) => c.id === id)!;
  const { result, error } = useRequest<{ before: Trace; after: Trace }>({
    kind: "closure",
    start: selected.supply,
    id,
  });
  const interrupted = basin.canals.filter(
    (c) => result?.before[c.id] && !result.after[c.id],
  );
  const data = {
    scenario: "hypothetical complete closure",
    origin: selected.supply,
    release: basin.release,
    closed: id,
    removed: interrupted.map((c) => ({ id: c.id, name: c.name })),
  };
  return (
    <>
      <p>
        ¿Qué rutas desde la fuente de agua se perderían si se cerrara
        completamente la entrada de un canal? El cálculo usa los orígenes
        declarados por la CNR.
      </p>
      <label>
        Canal de entrada
        <select value={id} onChange={(e) => choose(e.target.value)}>
          {basin.canals.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {waterSource(c.source)}
            </option>
          ))}
        </select>
      </label>
      <strong>
        {waterSource(selected.source)} → {selected.name}
      </strong>
      <p>
        La red de referencia incluye todas las conexiones posibles. No hay
        registro de apertura ni de entregas efectivas en este ejercicio.
      </p>
      {error && <p role="alert">No se pudo comparar la red.</p>}
      {result && (
        <>
          <div className="line">
            <h3>Rutas interrumpidas</h3>
            <b>{interrupted.length}</b>
          </div>
          <ul className="affected">
            {interrupted.map((c) => (
              <li key={c.id}>{c.name}</li>
            ))}
          </ul>
          <a
            download="cierre-hipotetico.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(data))
            }
          >
            Exportar escenario sintético
          </a>
        </>
      )}
    </>
  );
}
