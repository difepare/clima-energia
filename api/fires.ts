// Proxy de NASA FIRMS: la clave vive solo en el servidor (variable FIRMS_MAP_KEY).
const FIRMS_HOST = "https://firms.modaps.eosdis.nasa.gov";
const SOURCES = new Set(["VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT"]);
const MAX_WIDTH_DEG = 30;
const MAX_HEIGHT_DEG = 15;

function fail(message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request): Promise<Response> {
  const key = process.env.FIRMS_MAP_KEY;
  if (!key) return fail("Servicio de incendios no configurado", 500);

  const q = new URL(request.url).searchParams;

  const source = q.get("source") ?? "VIIRS_NOAA20_NRT";
  if (!SOURCES.has(source)) return fail("Fuente no permitida", 400);

  const days = Number(q.get("days") ?? "1");
  if (!Number.isInteger(days) || days < 1 || days > 3) {
    return fail("Parámetro days inválido (1 a 3)", 400);
  }

  const parts = (q.get("bbox") ?? "").split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    return fail("Parámetro bbox inválido", 400);
  }
  const [west, south, east, north] = parts;
  const valid =
    west >= -180 &&
    east <= 180 &&
    south >= -90 &&
    north <= 90 &&
    west < east &&
    south < north &&
    east - west <= MAX_WIDTH_DEG &&
    north - south <= MAX_HEIGHT_DEG;
  if (!valid) return fail("bbox fuera de rango o demasiado grande", 400);

  let upstream: Response;
  try {
    upstream = await fetch(
      `${FIRMS_HOST}/api/area/csv/${encodeURIComponent(key)}/${source}/${west},${south},${east},${north}/${days}`,
      { signal: AbortSignal.timeout(15_000) },
    );
  } catch {
    return fail("No se pudo contactar a FIRMS", 502);
  }
  if (!upstream.ok) return fail(`FIRMS respondió ${upstream.status}`, 502);

  const text = await upstream.text();
  // Un error de clave llega como texto con estado 200: no se cachea ni se reenvía.
  if (!text.startsWith("latitude")) return fail("Respuesta inesperada de FIRMS", 502);

  return new Response(text, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "cache-control": "public, s-maxage=900, stale-while-revalidate=300",
    },
  });
}