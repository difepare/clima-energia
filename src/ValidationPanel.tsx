import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useModelVsSatellite } from "./useModelVsSatellite";
import { compareSeries } from "./validation";
import type { City } from "./types";
import { dailyErrors, maeBySky } from "./daily";
const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;
const cell = { padding: "4px 8px", borderBottom: "1px solid #eee" } as const;
const num = { ...cell, textAlign: "right" } as const;
export function ValidationPanel({
  city,
  onSelectDay,
}: {
  city: City;
  onSelectDay?: (date: string) => void;
}) {
  const [days, setDays] = useState(7);
  const { pairs, loading, fetching, error } = useModelVsSatellite(city, days);

  const stats = useMemo(
    () =>
      compareSeries(
        pairs.map((p) => p.model),
        pairs.map((p) => p.satellite),
      ),
    [pairs],
  );

  const daylight = useMemo(() => pairs.filter((p) => p.model > 5 || p.satellite > 5), [pairs]);

  const axisMax = useMemo(() => {
    const peak = daylight.reduce((m, p) => Math.max(m, p.model, p.satellite), 0);
    return Math.max(100, Math.ceil(peak / 100) * 100);
  }, [daylight]);
  const lineData = useMemo(
  () => pairs.map((p) => ({ ...p, t: new Date(p.time).getTime() })),
  [pairs],
);

const dayTicks = useMemo(() => {
  if (lineData.length === 0) return [];
  const first = new Date(lineData[0].t);
  first.setHours(0, 0, 0, 0);
  const last = lineData[lineData.length - 1].t;
  const all: number[] = [];
  for (let d = first.getTime(); d <= last; ) {
    all.push(d);
    const next = new Date(d);
    next.setDate(next.getDate() + 1); // evita errores por cambio de hora
    d = next.getTime();
  }
  const step = Math.ceil(all.length / 7); // máximo ~7 etiquetas
  return all.filter((_, i) => i % step === 0);
}, [lineData]);

  const dayLabel = (t: number) =>
  new Date(t).toLocaleDateString("es", { day: "numeric", month: "short" });
    const daily = useMemo(() => dailyErrors(pairs), [pairs]);
  const bySky = useMemo(() => maeBySky(daily), [daily]);
  const dayName = (d: string) =>
    new Date(`${d}T12:00`).toLocaleDateString("es", { day: "numeric", month: "short" });
  return (
    <section style={card}>
      <h2>Modelo frente a satélite (radiación global)</h2>

      <label>
        Periodo{" "}
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={3}>Últimos 3 días</option>
          <option value={7}>Últimos 7 días</option>
          <option value={14}>Últimos 14 días</option>
        </select>
      </label>
      {fetching && <span style={{ marginLeft: 12 }}>Actualizando…</span>}

      {loading && <p>Comparando series…</p>}
      {error && <p role="alert">Error: {error}</p>}

      {!loading && !error && !stats && <p>No hay suficientes horas con luz para comparar.</p>}

      {stats && (
        <>
          <ul>
            <li>Horas con luz comparadas: <strong>{stats.n}</strong></li>
            <li>Radiación media (satélite): {stats.meanRef.toFixed(0)} W/m²</li>
            <li>
              Sesgo (modelo − satélite): <strong>{stats.mbe.toFixed(1)} W/m²</strong> (
              {stats.rmbePct.toFixed(1)} %)
            </li>
            <li>Error absoluto medio (MAE): {stats.mae.toFixed(1)} W/m²</li>
            <li>Raíz del error cuadrático medio (RMSE): {stats.rmse.toFixed(1)} W/m²</li>
            <li>Correlación (r): {stats.r === null ? "–" : stats.r.toFixed(3)}</li>
          </ul>

          <ResponsiveContainer width="100%" height={280}>
                                    <LineChart data={lineData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                ticks={dayTicks}
                tickFormatter={dayLabel}
              />
              <YAxis />
              <Tooltip
                labelFormatter={(t) =>
                  new Date(t as number).toLocaleString("es", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                }
              />
              <Legend />
              <Line dataKey="model" name="Modelo" stroke="#7c3aed" dot={false} />
              <Line dataKey="satellite" name="Satélite" stroke="#f59e0b" dot={false} />
            </LineChart>
          </ResponsiveContainer>

          <h3>Dispersión (horas con luz)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="satellite"
                name="Satélite"
                unit=" W/m²"
                domain={[0, axisMax]}
              />
              <YAxis
                type="number"
                dataKey="model"
                name="Modelo"
                unit=" W/m²"
                domain={[0, axisMax]}
              />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} />
              <ReferenceLine
                segment={[
                  { x: 0, y: 0 },
                  { x: axisMax, y: axisMax },
                ]}
                stroke="#999"
                strokeDasharray="4 4"
              />
              <Scatter data={daylight} fill="#7c3aed" fillOpacity={0.5} />
            </ScatterChart>
          </ResponsiveContainer>

          <p style={{ fontSize: 13, color: "#555" }}>
                      <h3>Error por día</h3>
                    <p style={{ fontSize: 13, color: "#555" }}>
                    Haz clic en un día para ver las nubes de ese día en el mapa de NASA (más abajo).
                    </p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }}>
              <thead>
                <tr>
                  <th style={{ ...cell, textAlign: "left" }}>Día</th>
                  <th style={{ ...cell, textAlign: "left" }}>Cielo*</th>
                  <th style={num}>Horas</th>
                  <th style={num}>Satélite (kWh/m²)</th>
                  <th style={num}>Modelo (kWh/m²)</th>
                  <th style={num}>Diferencia</th>
                  <th style={num}>MAE (W/m²)</th>
                </tr>
              </thead>
              <tbody>
                {daily.map((d) => (
                  <tr key={d.date}>
                    <td style={cell}>
                <button
                 type="button"
                 onClick={() => onSelectDay?.(d.date)}
                 style={{
                 background: "none",
                 border: "none",
                 padding: 0,
                 font: "inherit",
                 color: "#2563eb",
                cursor: "pointer",
                textDecoration: "underline",
                }}
                 >
                {dayName(d.date)}
                </button>
                </td>
                    <td style={cell}>{d.sky}</td>
                    <td style={num}>{d.hours}</td>
                    <td style={num}>{d.satKwh.toFixed(2)}</td>
                    <td style={num}>{d.modelKwh.toFixed(2)}</td>
                    <td style={num}>
                      {d.biasPct === null
                        ? "–"
                        : `${d.biasPct > 0 ? "+" : ""}${d.biasPct.toFixed(0)} %`}
                    </td>
                    <td style={num}>{d.mae.toFixed(0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 13, color: "#555" }}>
            MAE medio por tipo de cielo:{" "}
            {(["despejado", "parcial", "nublado"] as const)
              .filter((k) => bySky[k] !== undefined)
              .map((k) => `${k} ${(bySky[k] ?? 0).toFixed(0)} W/m²`)
              .join(" · ") || "–"}
            . *El cielo es relativo al día más soleado del periodo (≥80 % despejado, 50–80 %
            parcial, &lt;50 % nublado); no es un índice de claridad real. Diferencia positiva:
            el modelo da más radiación que el satélite.
          </p>
            La línea punteada es la coincidencia perfecta. Puntos por encima: el modelo da más
            radiación que el satélite; por debajo, menos. Una explicación posible son las nubes
            (que cada fuente detecta de forma distinta) o desfases de pocas horas, pero estos
            datos no permiten distinguirlas. Ninguna de las dos series es medición en tierra: es
            el contraste entre un modelo numérico y una estimación derivada de satélite (GOES-19
            en América, según la documentación de Open-Meteo).
          </p>
        </>
      )}
    </section>
  );
}