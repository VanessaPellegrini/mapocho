import type { Reach } from "./model";

const names: Record<string, string> = {
  "rio san francisco": "Río San Francisco",
  "rio molina": "Río Molina",
  "rio mapocho": "Río Mapocho",
  "rio maipo 1a seccion": "Río Maipo · 1ª sección",
  "rio maipo 2a seccion": "Río Maipo · 2ª sección",
  "rio maipo 3a seccion": "Río Maipo · 3ª sección",
};
export function waterSource(key: string) {
  return names[key] ?? key;
}

export function Supply({ canal }: { canal: Reach }) {
  if (!canal.source) return null;
  const meters = canal.gapMeters ?? 0;
  return (
    <>
      <small>
        {waterSource(canal.source)} · Origen según la CNR · {canal.origin}
      </small>
      {meters > 1000 && (
        <p role="note">
          Revisar trazado ·{" "}
          {(meters / 1000).toLocaleString("es-CL", {
            maximumFractionDigits: 1,
          })}{" "}
          km entre el extremo más cercano y el origen declarado. La conexión
          figura en la ficha. Falta verificarla en terreno.
        </p>
      )}
    </>
  );
}
