import { lazy, Suspense, useState } from "react";
import { useCurrentWeather } from "./useCurrentWeather";
import { useHourlyForecast } from "./useHourlyForecast";
import { HourlyCharts } from "./HourlyCharts";
import { CitySearch } from "./CitySearch";
import { EnergyPanel } from "./EnergyPanel";
import { useDebouncedValue } from "./useDebouncedValue";
import type { City } from "./types";
import { ClimatologyPanel } from "./ClimatologyPanel";
import { ValidationPanel } from "./ValidationPanel";
import { AlertsPanel } from "./AlertsPanel";
// Los mapas se cargan bajo demanda (code-splitting): Leaflet no pesa en la carga inicial.
const CloudPanel = lazy(() => import("./CloudPanel").then((m) => ({ default: m.CloudPanel })));
const QuakePanel = lazy(() => import("./QuakePanel").then((m) => ({ default: m.QuakePanel })));

const DEFAULT_CITY: City = {
  name: "Toronto",
  latitude: 43.6532,
  longitude: -79.3832,
};

const PRESETS: City[] = [
  DEFAULT_CITY,
  { name: "Bogotá", latitude: 4.711, longitude: -74.0721 },
  { name: "Quito", latitude: -0.1807, longitude: -78.4678 },
  { name: "Lima", latitude: -12.0464, longitude: -77.0428 },
  { name: "Santiago", latitude: -33.4489, longitude: -70.6693 },
  { name: "Buenos Aires", latitude: -34.6037, longitude: -58.3816 },
  { name: "Phoenix", latitude: 33.4484, longitude: -112.074 },
  { name: "Ciudad de México", latitude: 19.4326, longitude: -99.1332 },
];

const STORAGE_KEY = "clima-energia:city";

function loadCity(): City {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as City;
  } catch {
    // almacenamiento no disponible o dato corrupto: usamos la ciudad por defecto
  }
  return DEFAULT_CITY;
}

export default function App() {
  // 1) Primero la ciudad, porque lo demás depende de ella
  const [city, setCity] = useState<City>(loadCity);

  // 2) Inclinación: la sugerida (|latitud|) o la que elija el usuario
  const [customTilt, setCustomTilt] = useState<number | null>(null);
  const tilt = customTilt ?? Math.min(Math.round(Math.abs(city.latitude)), 90);
  const debouncedTilt = useDebouncedValue(tilt, 400);

  // 3a) Día elegido en la tabla de error, para mostrar sus nubes en el mapa de NASA
  const [cloudDate, setCloudDate] = useState<string | null>(null);
  // 3b) Mezcla solar/eólica: la comparten el panel de energía y las alertas
  const [solarShare, setSolarShare] = useState(50);

  // 4) Datos (cada hook, una sola vez)
  const current = useCurrentWeather(city);
  const hourly = useHourlyForecast(city, debouncedTilt);

  function handleSelect(next: City) {
    setCity(next);
    setCustomTilt(null); // cada ciudad vuelve a su inclinación sugerida
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // sin persistencia, la app sigue funcionando
    }
  }

  function showClouds(date: string) {
    setCloudDate(date);
    document.getElementById("nubes")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main style={{ padding: 24, maxWidth: 900, margin: "0 auto" }}>
      <h1>Clima y energía: {city.name}</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {PRESETS.map((p) => (
          <button key={p.name} type="button" onClick={() => handleSelect(p)}>
            {p.name}
          </button>
        ))}
      </div>

      <CitySearch onSelect={handleSelect} />

      {current.loading && <p>Cargando…</p>}
      {current.error && <p role="alert">Error: {current.error}</p>}
      {current.data && (
        <ul>
          <li>
            Temperatura: {current.data.current.temperature_2m}{" "}
            {current.data.current_units.temperature_2m}
          </li>
          <li>
            Humedad: {current.data.current.relative_humidity_2m}{" "}
            {current.data.current_units.relative_humidity_2m}
          </li>
          <li>
            Viento (10 m): {current.data.current.wind_speed_10m}{" "}
            {current.data.current_units.wind_speed_10m}
          </li>
          <li>
            Radiación solar: {current.data.current.shortwave_radiation}{" "}
            {current.data.current_units.shortwave_radiation}
          </li>
        </ul>
      )}

      {hourly.error && <p role="alert">Error en el gráfico: {hourly.error}</p>}
      {hourly.loading ? <p>Cargando gráficos…</p> : <HourlyCharts points={hourly.points} />}

      <label style={{ display: "block", margin: "8px 0" }}>
        Inclinación del panel: {tilt}° · orientado al {city.latitude >= 0 ? "sur" : "norte"}
        <input
          type="range"
          min={0}
          max={90}
          value={tilt}
          onChange={(e) => setCustomTilt(Number(e.target.value))}
          style={{ display: "block", width: "100%", maxWidth: 360 }}
        />
      </label>

      {!hourly.loading && (
  <EnergyPanel
    points={hourly.points}
    solarShare={solarShare}
    onSolarShareChange={setSolarShare}
  />
)}
{!hourly.loading && (
  <AlertsPanel
    points={hourly.points}
    solarShare={solarShare}
    now={current.data?.current.time ?? null}
  />
)}

      <ClimatologyPanel
        key={`${city.latitude},${city.longitude},${debouncedTilt}`}
        city={city}
        tilt={debouncedTilt}
      />

      <ValidationPanel city={city} onSelectDay={showClouds} />

      <Suspense fallback={<p>Cargando mapas…</p>}>
        <CloudPanel city={city} date={cloudDate} onDateChange={setCloudDate} />
        <QuakePanel city={city} />
      </Suspense>

      <footer style={{ fontSize: 13, color: "#555", margin: "32px 0" }}>
        Datos meteorológicos de <a href="https://open-meteo.com/">Open-Meteo.com</a> (licencia
        CC BY 4.0), con reanálisis ERA5 de Copernicus/ECMWF. Estimaciones simplificadas con fines
        educativos. Sismos: USGS Earthquake Hazards Program. Imágenes de satélite: NASA GIBS /
        EOSDIS. Mapa base de sismos: contribuidores de OpenStreetMap.
      </footer>
    </main>
  );
}