/** Radio del círculo en píxeles: crece con la magnitud. */
export function magnitudeRadius(mag: number): number {
  return 2 + (mag * mag) / 3;
}

/** Color según la profundidad del foco (km). */
export function depthColor(depthKm: number): string {
  if (depthKm < 35) return "#ef4444"; // superficial
  if (depthKm < 70) return "#f97316";
  if (depthKm < 300) return "#eab308";
  return "#3b82f6"; // profundo
}

/** Distancia entre dos puntos de la Tierra (fórmula del haversine), en km. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** "hace 5 min", "hace 3 h", "hace 2 d". */
export function timeAgo(timeMs: number, nowMs: number): string {
  const minutes = Math.max(0, Math.round((nowMs - timeMs) / 60_000));
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
}