import { Circle, CircleMarker, Popup } from "react-leaflet";
import { fireColor, topByFrp, type Fire } from "./firms";

export const MAX_FIRES_DRAWN = 1500;

interface Props {
  lat: number;
  lon: number;
  radiusKm: number;
  fires: Fire[];
}

const CONF_LABEL = { high: "alta", nominal: "nominal", low: "baja", unknown: "desconocida" };

export function FireLayer({ lat, lon, radiusKm, fires }: Props) {
  const drawn = topByFrp(fires, MAX_FIRES_DRAWN);
  return (
    <>
      <Circle
        center={[lat, lon]}
        radius={radiusKm * 1000}
        pathOptions={{ color: "#444", weight: 1, dashArray: "6 6", fill: false }}
      />
      {drawn.map((f) => (
        <CircleMarker
          key={`${f.lat},${f.lon},${f.acquiredAt},${f.satellite}`}
          center={[f.lat, f.lon]}
          radius={4}
          pathOptions={{
            color: fireColor(f.confidence),
            fillColor: fireColor(f.confidence),
            fillOpacity: 0.7,
            weight: 1,
          }}
        >
          <Popup>
            {f.acquiredAt.slice(0, 16).replace("T", " ")} UTC
            <br />
            Potencia: {f.frp === null ? "s/d" : `${f.frp} MW`}
            <br />
            Confianza: {CONF_LABEL[f.confidence]} · Satélite: {f.satellite}
          </Popup>
        </CircleMarker>
      ))}
    </>
  );
}