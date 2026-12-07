import { useMemo, useState } from "react";
import { Circle, CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useEarthquakes } from "./useEarthquakes";
import { depthColor, haversineKm, magnitudeRadius, timeAgo } from "./quakes";
import type { City, Quake } from "./types";

const NEARBY_KM = 300;

const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;

const LEGEND = [
  { color: "#ef4444", label: "< 35 km" },
  { color: "#f97316", label: "35–70 km" },
  { color: "#eab308", label: "70–300 km" },
  { color: "#3b82f6", label: "> 300 km" },
];

export function QuakePanel({ city }: { city: City }) {
  const [days, setDays] = useState(7);
  const [minMag, setMinMag] = useState(2.5);
  const { quakes, truncated, updatedAt, loading, fetching, error } = useEarthquakes(days, minMag);

  const summary = useMemo(() => {
    const strongestOf = (list: Quake[]) =>
      list.reduce<Quake | null>((best, q) => (!best || q.mag > best.mag ? q : best), null);
    const nearby = quakes.filter(
      (q) => haversineKm(city.latitude, city.longitude, q.lat, q.lon) <= NEARBY_KM,
    );
    return {
      strongest: strongestOf(quakes),
      nearbyCount: nearby.length,
      strongestNearby: strongestOf(nearby),
    };
  }, [quakes, city.latitude, city.longitude]);

  return (
    <section style={card}>
      <h2>Sismos en América (USGS)</h2>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 12 }}>
        <label>
          Periodo{" "}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={1}>Últimas 24 horas</option>
            <option value={7}>Últimos 7 días</option>
            <option value={30}>Últimos 30 días</option>
          </select>
        </label>
        <label>
          Magnitud mínima{" "}
          <select value={minMag} onChange={(e) => setMinMag(Number(e.target.value))}>
            <option value={2.5}>2.5</option>
            <option value={4.5}>4.5</option>
            <option value={6}>6.0</option>
          </select>
        </label>
        {fetching && <span>Actualizando…</span>}
      </div>

      {loading && <p>Cargando sismos…</p>}
      {error && <p role="alert">Error: {error}</p>}
      {truncated && (
        <p role="status">Mostrando solo los 2000 sismos más recientes; sube la magnitud mínima para ver menos.</p>
      )}

      {!loading && !error && (
        <ul>
          <li>
            <strong>{quakes.length}</strong> sismos en el mapa.
            {summary.strongest && (
              <>
                {" "}
                El mayor: M{summary.strongest.mag.toFixed(1)}, {summary.strongest.place} (
                {timeAgo(summary.strongest.time, updatedAt)}).
              </>
            )}
          </li>
          <li>
            A menos de {NEARBY_KM} km de {city.name}: <strong>{summary.nearbyCount}</strong>
            {summary.strongestNearby && <> (el mayor, M{summary.strongestNearby.mag.toFixed(1)})</>}.
          </li>
        </ul>
      )}

      <MapContainer
        center={[12, -80]}
        zoom={3}
        minZoom={2}
        preferCanvas
        style={{ height: 520, borderRadius: 8 }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Circle
          center={[city.latitude, city.longitude]}
          radius={NEARBY_KM * 1000}
          pathOptions={{ color: "#2563eb", weight: 1, dashArray: "6", fill: false }}
        />

        {quakes.map((q) => (
          <CircleMarker
            key={q.id}
            center={[q.lat, q.lon]}
            radius={magnitudeRadius(q.mag)}
            pathOptions={{
              color: depthColor(q.depthKm),
              fillColor: depthColor(q.depthKm),
              fillOpacity: 0.45,
              weight: 1,
            }}
          >
            <Popup>
              <strong>M{q.mag.toFixed(1)}</strong> · {q.place}
              <br />
              {timeAgo(q.time, updatedAt)} · profundidad {q.depthKm.toFixed(0)} km
              {q.tsunami && (
                <>
                  <br />
                  Con aviso de tsunami asociado
                </>
              )}
              <br />
              <a href={q.url} target="_blank" rel="noreferrer">
                Ver en el USGS
              </a>
            </Popup>
          </CircleMarker>
        ))}

        <CircleMarker
          center={[city.latitude, city.longitude]}
          radius={7}
          pathOptions={{ color: "#111", fillColor: "#fff", fillOpacity: 1, weight: 3 }}
        >
          <Popup>{city.name}</Popup>
        </CircleMarker>
      </MapContainer>

      <p style={{ fontSize: 13, color: "#555" }}>
        Tamaño = magnitud. Color = profundidad:{" "}
        {LEGEND.map((l) => (
          <span key={l.label} style={{ marginRight: 10 }}>
            <span style={{ color: l.color }}>●</span> {l.label}
          </span>
        ))}
        · Círculo azul: radio de {NEARBY_KM} km alrededor de {city.name}. Datos: USGS Earthquake
        Hazards Program.
      </p>
    </section>
  );
}