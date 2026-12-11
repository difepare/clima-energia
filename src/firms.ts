export interface BBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export type FireConfidence = "low" | "nominal" | "high" | "unknown";

export interface Fire {
  lat: number;
  lon: number;
  frp: number | null; // potencia radiativa del foco, MW
  brightK: number | null; // temperatura de brillo (banda I-4), K
  confidence: FireConfidence;
  acquiredAt: string; // ISO en UTC
  dayNight: "D" | "N" | "?";
  satellite: string;
}

const KM_PER_DEG = 111.195;
const EARTH_RADIUS_KM = 6371;

// Caja que contiene el círculo de radio `radiusKm`, redondeada hacia fuera a múltiplos de
// `snap` grados: así ciudades cercanas comparten la misma consulta y la caché rinde más.
export function bboxAround(lat: number, lon: number, radiusKm: number, snap = 0.5): BBox {
  const dLat = radiusKm / KM_PER_DEG;
  const cosLat = Math.max(Math.cos((lat * Math.PI) / 180), 0.1);
  const dLon = radiusKm / (KM_PER_DEG * cosLat);
  const down = (v: number) => Math.floor(v / snap) * snap;
  const up = (v: number) => Math.ceil(v / snap) * snap;
  return {
    west: Math.max(-180, down(lon - dLon)),
    south: Math.max(-90, down(lat - dLat)),
    east: Math.min(180, up(lon + dLon)),
    north: Math.min(90, up(lat + dLat)),
  };
}

export function formatBbox(b: BBox): string {
  return `${b.west},${b.south},${b.east},${b.north}`;
}

function num(raw: string | undefined): number | null {
  const v = (raw ?? "").trim();
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toIso(date: string | undefined, time: string | undefined): string | null {
  const d = (date ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const raw = (time ?? "").replace(":", "").trim();
  if (raw === "") return null;
  const t = raw.padStart(4, "0"); // "3" -> "0003", "1950" -> "1950", "11:47" -> "1147"
  if (!/^\d{4}$/.test(t)) return null;
  const hh = Number(t.slice(0, 2));
  const mm = Number(t.slice(2, 4));
  if (hh > 23 || mm > 59) return null;
  return `${d}T${t.slice(0, 2)}:${t.slice(2, 4)}:00Z`;
}

function confidenceOf(raw: string | undefined): FireConfidence {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "l" || v === "low") return "low";
  if (v === "n" || v === "nominal") return "nominal";
  if (v === "h" || v === "high") return "high";
  return "unknown";
}

function dayNightOf(raw: string | undefined): "D" | "N" | "?" {
  const v = (raw ?? "").trim().toUpperCase();
  return v === "D" || v === "N" ? v : "?";
}

// CSV de FIRMS (VIIRS). Si la primera línea no trae latitude/longitude, FIRMS devolvió un
// mensaje de error en texto: lanzamos sin mostrar el contenido.
export function parseFirmsCsv(text: string): Fire[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length === 0) throw new Error("Respuesta vacía de FIRMS");

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const iLat = col("latitude");
  const iLon = col("longitude");
  if (iLat < 0 || iLon < 0) throw new Error("Respuesta inesperada de FIRMS");

  const iBright = col("bright_ti4");
  const iDate = col("acq_date");
  const iTime = col("acq_time");
  const iSat = col("satellite");
  const iConf = col("confidence");
  const iFrp = col("frp");
  const iDn = col("daynight");

  const fires: Fire[] = [];
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const lat = num(c[iLat]);
    const lon = num(c[iLon]);
    const acquiredAt = toIso(c[iDate], c[iTime]);
    if (lat === null || lon === null || acquiredAt === null) continue;
    fires.push({
      lat,
      lon,
      frp: num(c[iFrp]),
      brightK: num(c[iBright]),
      confidence: confidenceOf(c[iConf]),
      acquiredAt,
      dayNight: dayNightOf(c[iDn]),
      satellite: (c[iSat] ?? "").trim(),
    });
  }
  return fires;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

// La consulta es una caja: sus esquinas quedan fuera del círculo y se descartan.
export function filterWithinRadius(
  fires: Fire[],
  lat: number,
  lon: number,
  radiusKm: number,
): Fire[] {
  return fires.filter((f) => distanceKm(lat, lon, f.lat, f.lon) <= radiusKm);
}

// Los más intensos primero (los que no traen frp, al final).
export function topByFrp(fires: Fire[], n: number): Fire[] {
  return [...fires].sort((a, b) => (b.frp ?? -1) - (a.frp ?? -1)).slice(0, n);
}
export function fireColor(c: FireConfidence): string {
  switch (c) {
    case "high":
      return "#b91c1c";
    case "nominal":
      return "#ea580c";
    case "low":
      return "#eab308";
    default:
      return "#6b7280";
  }
}