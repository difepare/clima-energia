import {
  WIND_CUT_OUT_MS,
  solarCapacityFactor,
  windCapacityFactor,
} from "./energy";
import type { HourlyPoint } from "./types";

export type AlertKind =
  | "BAJA_PRODUCCION"
  | "CAIDA_BRUSCA"
  | "VIENTO_ALTO"
  | "VIENTO_DE_CORTE"
  | "SIN_SOL_NI_VIENTO";

export type Severity = 1 | 2 | 3;

export interface OperationalAlert {
  kind: AlertKind;
  severity: Severity;
  start: string; // hora local de la ciudad, "YYYY-MM-DDTHH:mm"
  end: string;
  hours: number;
  message: string;
  action: string;
}

/** Todos los umbrales viven aquí: son decisiones de operación, no leyes físicas. */
export interface AlertConfig {
  /** Fracción solar de la mezcla (0 = todo eólico, 1 = todo solar). */
  mix: number;
  /** Por debajo de este factor de capacidad, la producción se considera baja. */
  lowCf: number;
  /** Horas de luz seguidas con producción baja para avisar / para avisar con severidad 3. */
  lowDaylightHours: number;
  lowDaylightHoursCritical: number;
  /** Caída (puntos de factor de capacidad) en `dropWindowHours` horas. */
  dropCf: number;
  dropWindowHours: number;
  /** Velocidad (m/s) a partir de la cual se avisa de viento fuerte. */
  windHighMs: number;
  /** Horas de luz seguidas con sol y viento bajos a la vez. */
  doubleLowHours: number;
  /** Ventana de "horas de luz" (hora local, ambos extremos incluidos). Simplificación. */
  dayStartHour: number;
  dayEndHour: number;
}

export const DEFAULT_CONFIG: AlertConfig = {
  mix: 0.5,
  lowCf: 0.1,
  lowDaylightHours: 6,
  lowDaylightHoursCritical: 14,
  dropCf: 0.35,
  dropWindowHours: 2,
  windHighMs: 20,
  doubleLowHours: 3,
  dayStartHour: 9,
  dayEndHour: 16,
};

const ACTIONS: Record<AlertKind, string> = {
  BAJA_PRODUCCION:
    "Revisar las reservas de almacenamiento y considerar respaldo de red o desplazar cargas flexibles.",
  CAIDA_BRUSCA:
    "Preparar reserva de respuesta rápida y volver a mirar el pronóstico en la próxima actualización.",
  VIENTO_ALTO:
    "Vigilar el pronóstico: se acerca al viento de corte. Revisar el estado de la turbina.",
  VIENTO_DE_CORTE:
    "La turbina se detiene por seguridad y la producción eólica es 0. Cubrir con almacenamiento o red.",
  SIN_SOL_NI_VIENTO:
    "Fallan las dos fuentes a la vez: depender del almacenamiento o de la red y evitar cargas no esenciales.",
};

export interface Hour {
  time: string;
  solar: number | null;
  wind: number | null;
  windMs: number | null;
  /** Producción combinada según la mezcla; null si falta un dato que la mezcla necesita. */
  combined: number | null;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Pasa el pronóstico a factores de capacidad. Usa radiación inclinada y viento a 120 m. */
export function toHours(points: HourlyPoint[], mix: number): Hour[] {
  const m = clamp01(mix);
  return points.map((p) => {
    const solar = solarCapacityFactor(p.gti);
    const wind = windCapacityFactor(p.wind120);
    const windMs = p.wind120 === null ? null : p.wind120 / 3.6;
    let combined: number | null = null;
    const needsSolar = m > 0;
    const needsWind = m < 1;
    if ((!needsSolar || solar !== null) && (!needsWind || wind !== null)) {
      combined = m * (solar ?? 0) + (1 - m) * (wind ?? 0);
    }
    return { time: p.time, solar, wind, windMs, combined };
  });
}

export const hourOf = (time: string): number => Number(time.slice(11, 13));

const isDaylight = (h: Hour, cfg: AlertConfig): boolean => {
  const hr = hourOf(h.time);
  return hr >= cfg.dayStartHour && hr <= cfg.dayEndHour;
};

/** Tramos [inicio, fin] (índices, ambos incluidos) de elementos consecutivos que cumplen `pred`. */
export function runs<T>(items: T[], pred: (x: T, i: number) => boolean): [number, number][] {
  const out: [number, number][] = [];
  let start = -1;
  for (let i = 0; i < items.length; i++) {
    if (pred(items[i], i)) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      out.push([start, i - 1]);
      start = -1;
    }
  }
  if (start >= 0) out.push([start, items.length - 1]);
  return out;
}

/**
 * Secuencia sobre la que se buscan rachas: las horas de luz, más las horas de noche que
 * `breaks` marque como "buenas". De noche la producción solar es cero por definición, así que
 * una noche sin producción no es noticia y se omite (un mal tiempo de varios días sigue siendo
 * un solo tramo). Pero una noche que SÍ produce (viento) debe cortar la racha, no atravesarla.
 */
function daylightSequence(
  hours: Hour[],
  cfg: AlertConfig,
  breaks: (h: Hour) => boolean,
): Hour[] {
  return hours.filter((h) => isDaylight(h, cfg) || breaks(h));
}

function lowProduction(hours: Hour[], cfg: AlertConfig): OperationalAlert[] {
  const day = daylightSequence(
    hours,
    cfg,
    (h) => h.combined !== null && h.combined >= cfg.lowCf,
  );
  return runs(day, (h) => h.combined !== null && h.combined < cfg.lowCf)
    .filter(([a, b]) => b - a + 1 >= cfg.lowDaylightHours)
    .map(([a, b]) => {
      const n = b - a + 1;
      return {
        kind: "BAJA_PRODUCCION" as const,
        severity: (n >= cfg.lowDaylightHoursCritical ? 3 : 2) as Severity,
        start: day[a].time,
        end: day[b].time,
        hours: n,
        message: `Producción por debajo del ${Math.round(cfg.lowCf * 100)} % de la capacidad durante ${n} horas de luz seguidas.`,
        action: ACTIONS.BAJA_PRODUCCION,
      };
    });
}

function sharpDrops(hours: Hour[], cfg: AlertConfig): OperationalAlert[] {
  const w = cfg.dropWindowHours;
  const m = clamp01(cfg.mix);
  const dropAt = (i: number): number => {
    if (i < w) return 0;
    const a = hours[i - w];
    const b = hours[i];
    let drop = 0;
    // El ocaso es predecible: la caída solar solo cuenta si ambos extremos son horas de luz.
    if (m > 0 && a.solar !== null && b.solar !== null && isDaylight(a, cfg) && isDaylight(b, cfg)) {
      drop += m * (a.solar - b.solar);
    }
    if (m < 1 && a.wind !== null && b.wind !== null) {
      drop += (1 - m) * (a.wind - b.wind);
    }
    return drop;
  };
  return runs(hours, (_, i) => dropAt(i) >= cfg.dropCf).map(([a, b]) => {
    let peak = 0;
    for (let i = a; i <= b; i++) peak = Math.max(peak, dropAt(i));
    const start = hours[a - w].time;
    return {
      kind: "CAIDA_BRUSCA" as const,
      severity: 2 as Severity,
      start,
      end: hours[b].time,
      hours: b - (a - w) + 1,
      message: `Caída de ${Math.round(peak * 100)} puntos de capacidad en ${w} horas.`,
      action: ACTIONS.CAIDA_BRUSCA,
    };
  });
}

function windAlerts(hours: Hour[], cfg: AlertConfig): OperationalAlert[] {
  const out: OperationalAlert[] = [];
  const speeds = (a: number, b: number) => {
    let peak = 0;
    for (let i = a; i <= b; i++) peak = Math.max(peak, hours[i].windMs ?? 0);
    return peak;
  };
  const make = (kind: "VIENTO_DE_CORTE" | "VIENTO_ALTO", severity: Severity) =>
    (r: [number, number]): OperationalAlert => {
      const peak = speeds(r[0], r[1]);
      return {
        kind,
        severity,
        start: hours[r[0]].time,
        end: hours[r[1]].time,
        hours: r[1] - r[0] + 1,
        message: `Viento de hasta ${peak.toFixed(0)} m/s (${(peak * 3.6).toFixed(0)} km/h) a 120 m.`,
        action: ACTIONS[kind],
      };
    };
  out.push(
    ...runs(hours, (h) => h.windMs !== null && h.windMs >= WIND_CUT_OUT_MS).map(
      make("VIENTO_DE_CORTE", 3),
    ),
    ...runs(
      hours,
      (h) => h.windMs !== null && h.windMs >= cfg.windHighMs && h.windMs < WIND_CUT_OUT_MS,
    ).map(make("VIENTO_ALTO", 1)),
  );
  return out;
}

function noSunNoWind(hours: Hour[], cfg: AlertConfig): OperationalAlert[] {
  const day = daylightSequence(hours, cfg, (h) => h.wind !== null && h.wind >= cfg.lowCf);
  return runs(
    day,
    (h) => h.solar !== null && h.wind !== null && h.solar < cfg.lowCf && h.wind < cfg.lowCf,
  )
    .filter(([a, b]) => b - a + 1 >= cfg.doubleLowHours)
    .map(([a, b]) => ({
      kind: "SIN_SOL_NI_VIENTO" as const,
      severity: 3 as Severity,
      start: day[a].time,
      end: day[b].time,
      hours: b - a + 1,
      message: `Sol y viento por debajo del ${Math.round(cfg.lowCf * 100)} % a la vez durante ${b - a + 1} horas de luz.`,
      action: ACTIONS.SIN_SOL_NI_VIENTO,
    }));
}

/**
 * Episodios de alerta sobre el pronóstico horario.
 * `fromTime` (hora local de la ciudad) descarta el pasado; sin él se analiza toda la serie.
 * Las alertas de una sola fuente no se evalúan si la mezcla no la usa.
 */
export function detectAlerts(
  points: HourlyPoint[],
  fromTime?: string,
  config: Partial<AlertConfig> = {},
): OperationalAlert[] {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const all = toHours(points, cfg.mix);
  const hours = fromTime ? all.filter((h) => h.time >= fromTime) : all;
  const m = clamp01(cfg.mix);

  const alerts = [
    ...lowProduction(hours, cfg),
    ...sharpDrops(hours, cfg),
    ...(m < 1 ? windAlerts(hours, cfg) : []),
    ...(m > 0 && m < 1 ? noSunNoWind(hours, cfg) : []),
  ];
  return alerts.sort((a, b) => b.severity - a.severity || a.start.localeCompare(b.start));
}