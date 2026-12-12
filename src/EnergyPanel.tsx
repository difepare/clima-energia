import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HourlyPoint } from "./types";
import { solarCapacityFactor, windCapacityFactor } from "./energy";

interface EnergyPoint {
  time: string;
  hour: string;
  solar: number | null; // % de capacidad
  wind: number | null;
  mix: number | null;
}

type Series = "solar" | "wind" | "mix";

const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;

interface Props {
  points: HourlyPoint[];
  solarShare: number;
  onSolarShareChange: (value: number) => void;
}

export function EnergyPanel({ points, solarShare, onSolarShareChange }: Props) {

  const data = useMemo<EnergyPoint[]>(() => {
    const share = solarShare / 100;
    return points.map((p) => {
      const s = solarCapacityFactor(p.gti);
      const w = windCapacityFactor(p.wind120);
      return {
        time: p.time,
        hour: p.hour,
        solar: s === null ? null : s * 100,
        wind: w === null ? null : w * 100,
        mix: s === null || w === null ? null : (share * s + (1 - share) * w) * 100,
      };
    });
  }, [points, solarShare]);

  // kWh producidos por cada kW instalado, por día (1 hora × factor = kWh/kW)
  const daily = useMemo(() => {
    const map = new Map<string, { solar: number; wind: number; mix: number }>();
    for (const d of data) {
      if (d.solar === null || d.wind === null || d.mix === null) continue;
      const day = d.time.slice(0, 10);
      const acc = map.get(day) ?? { solar: 0, wind: 0, mix: 0 };
      acc.solar += d.solar / 100;
      acc.wind += d.wind / 100;
      acc.mix += d.mix / 100;
      map.set(day, acc);
    }
    return [...map.entries()].map(([day, v]) => ({ day, ...v }));
  }, [data]);

  // En cuántas horas cada fuente supera el 10 % de su capacidad
  const hoursAbove = useMemo(() => {
    const valid = data.filter(
      (d) => d.solar !== null && d.wind !== null && d.mix !== null,
    );
    const count = (k: Series) =>
      valid.filter((d) => (d[k] as number) >= 10).length;
    return {
      total: valid.length,
      solar: count("solar"),
      wind: count("wind"),
      mix: count("mix"),
    };
  }, [data]);

  if (points.length === 0) return null;

  return (
    <section style={card}>
      <h2>Energía estimada (por kW instalado)</h2>

      <label style={{ display: "block", marginBottom: 12 }}>
        Mezcla: {solarShare} % solar / {100 - solarShare} % eólica
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={solarShare}
          onChange={(e) => onSolarShareChange(Number(e.target.value))}
          style={{ display: "block", width: "100%", maxWidth: 360 }}
        />
      </label>

      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="hour" interval={11} />
          <YAxis unit="%" domain={[0, 100]} />
          <Tooltip formatter={(v) => (typeof v === "number" ? `${v.toFixed(1)} %` : v)} />
          <Legend />
          <Line dataKey="solar" name="Solar" stroke="#f59e0b" dot={false} />
          <Line dataKey="wind" name="Eólica" stroke="#059669" dot={false} />
          <Line dataKey="mix" name="Mezcla" stroke="#7c3aed" strokeWidth={3} dot={false} />
        </LineChart>
      </ResponsiveContainer>

      <h3>Horas con producción útil (al menos 10 % de la capacidad; más es mejor)</h3>
      <table style={{ borderCollapse: "collapse", width: "100%", maxWidth: 480 }}>
        <thead>
          <tr>
            <th align="left">Día</th>
            <th align="right">Solar</th>
            <th align="right">Eólica</th>
            <th align="right">Mezcla</th>
          </tr>
        </thead>
        <tbody>
          {daily.map((d) => (
            <tr key={d.day}>
              <td>{d.day}</td>
              <td align="right">{d.solar.toFixed(2)}</td>
              <td align="right">{d.wind.toFixed(2)}</td>
              <td align="right">{d.mix.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Horas casi sin producción (menos del 5 % de capacidad; menos es mejor)</h3>
      <p>
        Solar: {hoursAbove.solar} de {hoursAbove.total} · Eólica: {hoursAbove.wind} de{" "}
        {hoursAbove.total} · Mezcla: {hoursAbove.mix} de {hoursAbove.total}
      </p>

      <p style={{ fontSize: 13, color: "#555" }}>
       Estimación simplificada: solar con rendimiento global 0.8 sobre la radiación en el plano
       del panel (con la inclinación elegida; sin sombras ni temperatura); eólica con una curva
       genérica (arranque 3 m/s, nominal 12 m/s, corte 25 m/s) y viento a 120 m.
       Es para aprender, no para dimensionar una instalación real.
      </p>
    </section>
  );
}