import type { RadiationPair } from "./types";

export interface ValidationStats {
  n: number; // horas comparadas
  meanRef: number; // radiación media de la referencia (satélite)
  mbe: number; // sesgo: modelo − referencia (positivo = el modelo da más)
  mae: number;
  rmse: number;
  r: number | null; // correlación de Pearson
  rmbePct: number; // sesgo en % de la media de la referencia
}

/** Empareja dos series por hora, descartando huecos. */
export function pairByTime(
  modelTime: string[],
  model: (number | null)[],
  satTime: string[],
  sat: (number | null)[],
): RadiationPair[] {
  const satByTime = new Map<string, number | null>();
  satTime.forEach((t, i) => satByTime.set(t, sat[i]));

  const pairs: RadiationPair[] = [];
  modelTime.forEach((t, i) => {
    const m = model[i];
    const s = satByTime.get(t);
    if (m === null || s === null || s === undefined) return;
    pairs.push({ time: t, hour: t.slice(5, 16).replace("T", " "), model: m, satellite: s });
  });
  return pairs;
}

/** Compara modelo y referencia solo en horas con luz (alguna serie > minLight W/m²). */
export function compareSeries(
  model: number[],
  reference: number[],
  minLight = 5,
): ValidationStats | null {
  const idx: number[] = [];
  for (let i = 0; i < model.length; i++) {
    if (model[i] > minLight || reference[i] > minLight) idx.push(i);
  }
  const n = idx.length;
  if (n < 2) return null;

  let sumRef = 0;
  let sumMod = 0;
  for (const i of idx) {
    sumRef += reference[i];
    sumMod += model[i];
  }
  const meanRef = sumRef / n;
  const meanMod = sumMod / n;

  let sumErr = 0;
  let sumAbs = 0;
  let sumSq = 0;
  let cov = 0;
  let varRef = 0;
  let varMod = 0;
  for (const i of idx) {
    const e = model[i] - reference[i];
    sumErr += e;
    sumAbs += Math.abs(e);
    sumSq += e * e;
    const dr = reference[i] - meanRef;
    const dm = model[i] - meanMod;
    cov += dr * dm;
    varRef += dr * dr;
    varMod += dm * dm;
  }

  const denom = Math.sqrt(varRef * varMod);
  return {
    n,
    meanRef,
    mbe: sumErr / n,
    mae: sumAbs / n,
    rmse: Math.sqrt(sumSq / n),
    r: denom > 0 ? cov / denom : null,
    rmbePct: meanRef > 0 ? (sumErr / n / meanRef) * 100 : 0,
  };
}