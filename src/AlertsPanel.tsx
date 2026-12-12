import { useMemo } from "react";
import { detectAlerts, type AlertKind, type Severity } from "./alerts";
import type { HourlyPoint } from "./types";

const card = {
  background: "#fff",
  borderRadius: 12,
  padding: 16,
  marginBottom: 24,
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
} as const;

// La severidad se dice con palabras, no solo con color.
const SEVERITY: Record<Severity, { label: string; color: string }> = {
  1: { label: "Atención", color: "#a16207" },
  2: { label: "Aviso", color: "#c2410c" },
  3: { label: "Crítica", color: "#b91c1c" },
};

const TITLE: Record<AlertKind, string> = {
  BAJA_PRODUCCION: "Baja producción prolongada",
  CAIDA_BRUSCA: "Caída brusca de producción",
  VIENTO_ALTO: "Viento fuerte",
  VIENTO_DE_CORTE: "Viento de corte",
  SIN_SOL_NI_VIENTO: "Sin sol ni viento",
};

// "2026-12-12T09:00" -> "12-12 09:00"
const short = (t: string) => t.slice(5, 16).replace("T", " ");

interface Props {
  points: HourlyPoint[];
  solarShare: number; // 0 a 100
  now: string | null; // hora local actual de la ciudad, "YYYY-MM-DDTHH:mm"
}

export function AlertsPanel({ points, solarShare, now }: Props) {
  // Desde el inicio de la hora en curso; sin dato de hora actual, se analiza toda la serie.
  const from = now ? `${now.slice(0, 13)}:00` : undefined;

  const alerts = useMemo(
    () => detectAlerts(points, from, { mix: solarShare / 100 }),
    [points, from, solarShare],
  );

  if (points.length === 0) return null;

  return (
    <section style={card}>
      <h2>Alertas operativas</h2>
      <p style={{ marginTop: 0 }}>
        {alerts.length === 0
          ? "Sin alertas en las horas de pronóstico disponibles."
          : `${alerts.length} ${alerts.length === 1 ? "alerta" : "alertas"} en el pronóstico, de mayor a menor severidad.`}{" "}
        Mezcla analizada: {solarShare} % solar / {100 - solarShare} % eólica.
      </p>

      {alerts.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {alerts.map((a) => (
            <li
              key={`${a.kind}-${a.start}`}
              style={{
                borderLeft: `4px solid ${SEVERITY[a.severity].color}`,
                padding: "8px 12px",
                marginBottom: 12,
                background: "#fafafa",
              }}
            >
              <strong style={{ color: SEVERITY[a.severity].color }}>
                {SEVERITY[a.severity].label}
              </strong>{" "}
              · <strong>{TITLE[a.kind]}</strong>
              <div style={{ fontSize: 13, color: "#555" }}>
                {short(a.start)} → {short(a.end)} · {a.hours} h
              </div>
              <div>{a.message}</div>
              <div style={{ fontSize: 14 }}>
                <em>Qué hacer:</em> {a.action}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p style={{ fontSize: 13, color: "#555" }}>
        Son reglas aplicadas a un pronóstico, no una garantía: el pronóstico cambia y se equivoca.
        Los umbrales (por ejemplo, producción baja por debajo del 10 % de la capacidad) son
        decisiones de operación y se pueden ajustar. De noche no se avisa de producción solar
        baja, porque es cero por definición. Horas de luz simplificadas: 09:00 a 16:00 hora
        local.
      </p>
    </section>
  );
}