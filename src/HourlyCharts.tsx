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

interface Props {
  points: HourlyPoint[];
}

const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;

export function HourlyCharts({ points }: Props) {
  return (
    <>
      <section style={card}>
        <h2>Radiación solar (W/m²)</h2>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={points}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hour" interval={11} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line dataKey="ghi" name="Global (GHI)" stroke="#f59e0b" dot={false} />
            <Line dataKey="dni" name="Directa normal (DNI)" stroke="#dc2626" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </section>

      <section style={card}>
        <h2>Viento (km/h)</h2>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={points}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hour" interval={11} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line dataKey="wind10" name="A 10 m" stroke="#2563eb" dot={false} />
            <Line dataKey="wind120" name="A 120 m" stroke="#059669" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </section>
    </>
  );
}