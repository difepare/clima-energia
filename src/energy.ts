/** Factor de capacidad solar (0 a 1) a partir de la radiación global horizontal. */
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
  cutIn = 3, // m/s
  rated = 12, // m/s
  cutOut = 25, // m/s
): number | null {
  if (speedKmh === null) return null;
  const v = speedKmh / 3.6; // km/h → m/s
  if (v < cutIn || v >= cutOut) return 0;
  if (v >= rated) return 1;
  return (v ** 3 - cutIn ** 3) / (rated ** 3 - cutIn ** 3);
}