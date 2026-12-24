import type { Inspection as Survey, Point } from "./model";
import { format } from "./session";
export type InspectionProps = {
  inspection: Survey;
  locate: (point: Point) => void;
};
type Props = InspectionProps & {
  date: string;
  setDate: (date: string) => void;
};
export function Inspection({ inspection, locate, date, setDate }: Props) {
  const active = date === inspection.date;
  return (
    <section className="survey">
      <h3>Los Bronces · Inspección SMA</h3>
      <p>
        Los puntos corresponden a la visita del {format(inspection.date)}. La
        planta y las muestras tienen coordenadas propias. El punto exacto de
        ingreso al cauce sigue sin verificar.
      </p>
      {!active && (
        <button className="primary" onClick={() => setDate(inspection.date)}>
          Ver la fecha de inspección
        </button>
      )}
      {active && (
        <>
          <p>
            La SMA identifica P2 como San Francisco. OpenStreetMap llama Dolores
            al cauce cercano. Conservamos ambas referencias.
          </p>
          {inspection.sites.map((site) => (
            <button key={site.id} onClick={() => locate(site.point)}>
              <strong>
                {site.id} · {site.name}
              </strong>
              {site.ph !== null && (
                <span>pH {site.ph.toLocaleString("es-CL")}</span>
              )}
              <small>
                {site.east} E · {site.north} N
              </small>
            </button>
          ))}
          <small>
            UTM 19S · WGS84. Lecturas de terreno de la DGA. El pH por sí solo no
            determina la aptitud del agua.
          </small>
        </>
      )}
      <a href={inspection.source} target="_blank" rel="noreferrer">
        {inspection.document} · pág. 26 del PDF
      </a>
    </section>
  );
}
