/** Factor de capacidad solar (0 a 1) a partir de la radiación global horizontal. */
export const WIND_CUT_IN_MS = 3;
export const WIND_RATED_MS = 12;
export const WIND_CUT_OUT_MS = 25;
export function solarCapacityFactor(
  ghi: number | null,
  performanceRatio = 0.8,
): number | null {
  if (ghi === null) return null;
  return Math.min((Math.max(ghi, 0) / 1000) * performanceRatio, 1);
}

/** Factor de capacidad eólico (0 a 1) con una curva de potencia genérica. */
export function windCapacityFactor(
  speedKmh: number | null,
  cutIn = WIND_CUT_IN_MS,
  rated = WIND_RATED_MS,
  cutOut = WIND_CUT_OUT_MS,
): number | null {
  if (speedKmh === null) return null;
  const v = speedKmh / 3.6; // km/h → m/s
  if (v < cutIn || v >= cutOut) return 0;
  if (v >= rated) return 1;
  return (v ** 3 - cutIn ** 3) / (rated ** 3 - cutIn ** 3);
}