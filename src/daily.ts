// Error modelo-vs-satélite agrupado por día.
// Los pares ya vienen alineados en el tiempo, así que la comparación diaria es justa.

export interface DailyInput {
  time: string; // "2026-11-23T14:00" (hora local de la ciudad)
  model: number;
  satellite: number;
}

export type SkyClass = "despejado" | "parcial" | "nublado" | "incompleto";

export interface DailyError {
  date: string; // "2026-11-23"
  hours: number; // horas con luz comparadas
  satKwh: number; // kWh/m² del día (satélite)
  modelKwh: number; // kWh/m² del día (modelo)
  biasPct: number | null; // (modelo − satélite) / satélite, en %
  mae: number; // W/m², solo horas con luz
  sky: SkyClass;
}

const COMPLETE_DAY_PAIRS = 20; // un día completo tiene ~24 pares

export function classifySky(ratio: number): Exclude<SkyClass, "incompleto"> {
  if (ratio >= 0.8) return "despejado";
  if (ratio >= 0.5) return "parcial";
  return "nublado";
}

export function dailyErrors(pairs: DailyInput[], threshold = 5): DailyError[] {
  const totalPairs = new Map<string, number>();
  const daylight = new Map<string, DailyInput[]>();

  for (const p of pairs) {
    const date = p.time.slice(0, 10);
    totalPairs.set(date, (totalPairs.get(date) ?? 0) + 1);
    if (!(p.model > threshold || p.satellite > threshold)) continue;
    const list = daylight.get(date);
    if (list) list.push(p);
    else daylight.set(date, [p]);
  }

  const days = [...daylight.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const sat = list.reduce((s, p) => s + p.satellite, 0);
      const mod = list.reduce((s, p) => s + p.model, 0);
      const abs = list.reduce((s, p) => s + Math.abs(p.model - p.satellite), 0);
      return {
        date,
        hours: list.length,
        satKwh: sat / 1000,
        modelKwh: mod / 1000,
        biasPct: sat > 0 ? ((mod - sat) / sat) * 100 : null,
        mae: abs / list.length,
        complete: (totalPairs.get(date) ?? 0) >= COMPLETE_DAY_PAIRS,
      };
    });

  // Referencia: el día completo con más radiación del periodo.
  const maxKwh = Math.max(0, ...days.filter((d) => d.complete).map((d) => d.satKwh));

  return days.map(({ complete, ...d }) => ({
    ...d,
    sky: !complete ? "incompleto" : classifySky(maxKwh > 0 ? d.satKwh / maxKwh : 0),
  }));
}

// MAE medio por tipo de cielo, ponderado por horas. Omite días incompletos.
export function maeBySky(days: DailyError[]): Partial<Record<SkyClass, number>> {
  const acc = new Map<SkyClass, { sum: number; hours: number }>();
  for (const d of days) {
    if (d.sky === "incompleto") continue;
    const a = acc.get(d.sky) ?? { sum: 0, hours: 0 };
    a.sum += d.mae * d.hours;
    a.hours += d.hours;
    acc.set(d.sky, a);
  }
  const out: Partial<Record<SkyClass, number>> = {};
  for (const [k, a] of acc) out[k] = a.sum / a.hours;
  return out;
}