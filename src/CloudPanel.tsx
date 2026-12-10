import { useState } from "react";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  GIBS_LAYERS,
  daysAgoUtc,
  gibsTileUrl,
  isIsoDate,
  isLayerAvailable,
  type GibsLayer,
} from "./gibs";
import type { City } from "./types";

const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;

const TODAY = daysAgoUtc(new Date(), 0);
const YESTERDAY = daysAgoUtc(new Date(), 1); // el mosaico de hoy suele estar incompleto

const layerLabel = (l: GibsLayer) => (l.endDate ? `${l.label} (hasta ${l.endDate})` : l.label);

interface Props {
  city: City;
  date: string | null;
  onDateChange: (date: string | null) => void;
}

export function CloudPanel({ city, date, onDateChange }: Props) {
  const [layerId, setLayerId] = useState<string>(GIBS_LAYERS[0].id);
  const layer = GIBS_LAYERS.find((l) => l.id === layerId) ?? GIBS_LAYERS[0];
  const day = date !== null && isIsoDate(date) ? date : YESTERDAY;
  const available = isLayerAvailable(layer, day);

  return (
    <section id="nubes" style={card}>
      <h2>Imagen de satélite (NASA GIBS)</h2>

      <label>
        Día (UTC){" "}
        <input
          type="date"
          value={day}
          min="2016-01-01"
          max={TODAY}
          onChange={(e) => onDateChange(e.target.value || null)}
        />
      </label>{" "}
      <label>
        Capa{" "}
        <select value={layerId} onChange={(e) => setLayerId(e.target.value)}>
          {GIBS_LAYERS.map((l) => (
            <option key={l.id} value={l.id}>
              {layerLabel(l)}
            </option>
          ))}
        </select>
      </label>

      {!available && (
        <p role="alert" style={{ color: "#b45309" }}>
          Esta capa no tiene imágenes para el {day} (terminó el {layer.endDate}). Elige otra capa.
        </p>
      )}

      <MapContainer
        key={`${city.latitude},${city.longitude}`}
        center={[city.latitude, city.longitude]}
        zoom={6}
        minZoom={3}
        maxZoom={10}
        preferCanvas
        style={{ height: 420, marginTop: 12 }}
      >
        <TileLayer
          key={`${layer.id}-${day}`}
          url={gibsTileUrl(layer, day)}
          maxNativeZoom={layer.maxNativeZoom}
          maxZoom={10}
          attribution="Imágenes: NASA GIBS / EOSDIS"
        />
        <CircleMarker
          center={[city.latitude, city.longitude]}
          radius={6}
          pathOptions={{ color: "#dc2626", weight: 2, fillOpacity: 0.3 }}
        />
      </MapContainer>

      <p style={{ fontSize: 13, color: "#555" }}>
        Son pasadas diarias de satélites polares: sirven para ver el patrón de nubes del día, no
        para igualar hora por hora la radiación del modelo. Las zonas negras son huecos entre
        pasadas o noche polar. El día se interpreta en UTC; la tabla de error usa la fecha local de
        la ciudad. Terra y Suomi NPP ya no reciben datos nuevos, y Aqua se apagará en los próximos
        meses.
      </p>
    </section>
  );
}