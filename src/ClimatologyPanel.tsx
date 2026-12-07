import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useClimatology } from "./useClimatology";
import { hourlyStability } from "./stability";
import type { City, MonthlyEnergy } from "./types";

const THRESHOLD = 0.1; // 10 % de la capacidad instalada

const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;

/** Coeficiente de variación: desviación típica / media (menor = más estable). */
function cv(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean <= 0) return Infinity;
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

function bestMix(monthly: MonthlyEnergy[]) {
  let best = { share: 0, cv: Infinity };
  for (let share = 0; share <= 100; share += 5) {
    const mix = monthly.map(
      (m) => (share / 100) * m.solar + (1 - share / 100) * m.wind,
    );
    const c = cv(mix);
    if (c < best.cv) best = { share, cv: c };
  }
  return best;
}

export function ClimatologyPanel({ city, tilt }: { city: City; tilt: number }) {
  const [started, setStarted] = useState(false);
  const [shareOverride, setShareOverride] = useState<number | null>(null);
  const { monthly, series, loading, error } = useClimatology(city, tilt, started);

  const stats = useMemo(() => {
    if (monthly.length === 0) return null;
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    return {
      cvSolar: cv(monthly.map((m) => m.solar)),
      cvWind: cv(monthly.map((m) => m.wind)),
      best: bestMix(monthly),
      yearSolar: avg(monthly.map((m) => m.solar)) * 365,
      yearWind: avg(monthly.map((m) => m.wind)) * 365,
    };
  }, [monthly]);

  const share = shareOverride ?? stats?.best.share ?? 50;

  const scenarios = useMemo(() => {
    if (!series || !stats) return [];
    const run = (label: string, s: number) => ({
      label,
      ...hourlyStability(series.solar, series.wind, series.monthKey, s, THRESHOLD),
    });
    return [
      run("Solar sola", 100),
      run("Eólica sola", 0),
      run(`Mezcla ${share} % solar`, share),
    ];
  }, [series, stats, share]);

  return (
    <section style={card}>
      <h2>Estacionalidad (histórico de 3 años)</h2>

      {!started && monthly.length === 0 && (
      <button type="button" onClick={() => setStarted(true)}>
       Analizar histórico de {city.name}
      </button>
       )}
      {loading && <p>Cargando varios años de datos horarios…</p>}
      {error && <p role="alert">Error: {error}</p>}

      {stats && (
        <>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" />
              <YAxis unit=" kWh" />
              <Tooltip
                formatter={(v) => (typeof v === "number" ? `${v.toFixed(2)} kWh/kW·día` : v)}
              />
              <Legend />
              <Bar dataKey="solar" name="Solar" fill="#f59e0b" />
              <Bar dataKey="wind" name="Eólica" fill="#059669" />
            </BarChart>
          </ResponsiveContainer>

          <p>
            Producción anual estimada por kW instalado: solar{" "}
            <strong>{stats.yearSolar.toFixed(0)} kWh</strong> · eólica{" "}
            <strong>{stats.yearWind.toFixed(0)} kWh</strong>
          </p>

          <h3>Variación entre meses (menor = producción más estable)</h3>
          <ul>
            <li>Solar sola: {(stats.cvSolar * 100).toFixed(0)} %</li>
            <li>Eólica sola: {(stats.cvWind * 100).toFixed(0)} %</li>
            <li>
              Mejor mezcla: <strong>{stats.best.share} % solar / {100 - stats.best.share} % eólica</strong>{" "}
              → {(stats.best.cv * 100).toFixed(0)} %
            </li>
          </ul>

          <h3>Estabilidad hora a hora</h3>
          <label style={{ display: "block", marginBottom: 12 }}>
            Mezcla a evaluar: {share} % solar / {100 - share} % eólica
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={share}
              onChange={(e) => setShareOverride(Number(e.target.value))}
              style={{ display: "block", width: "100%", maxWidth: 360 }}
            />
          </label>

          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr>
                <th align="left">Escenario</th>
                <th align="right">Horas &lt; {THRESHOLD * 100} %</th>
                <th align="right">Racha máxima</th>
                <th align="right">CV horario</th>
                <th align="right">Batería (kWh/kW)</th>
                <th align="right">Autonomía</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((s) => (
                <tr key={s.label}>
                  <td>{s.label}</td>
                  <td align="right">{s.belowPct.toFixed(0)} %</td>
                  <td align="right">
                    {s.maxStreakHours} h ({(s.maxStreakHours / 24).toFixed(1)} d)
                  </td>
                  <td align="right">{(s.hourlyCv * 100).toFixed(0)} %</td>
                  <td align="right">{s.batteryKwhPerKw.toFixed(1)}</td>
                  <td align="right">{s.batteryHours.toFixed(0)} h</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p style={{ fontSize: 13, color: "#555" }}>
            Batería: mínimo teórico (sin pérdidas) para sostener una carga constante igual a la
            media de cada mes. No incluye la estacionalidad entre meses, que exigiría
            almacenamiento de otro tipo. Datos ERA5 (~25 km) con viento a 100 m: los reanálisis
            suavizan los extremos locales.
          </p>
        </>
      )}
    </section>
  );
}