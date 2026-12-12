import { describe, expect, it } from "vitest";
import {
  bboxAround,
  fireColor,
  filterWithinRadius,
  formatBbox,
  parseFirmsCsv,
  topByFrp,
  type Fire,
} from "./firms";

const HEADER =
  "latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight";

function row(time = "1950", conf = "n", lat = "-33.5", date = "2026-12-09"): string {
  return `${lat},-70.7,340.84,0.4,0.4,${date},${time},N20,VIIRS,${conf},2.0NRT,313.03,37.55,D`;
}

function fire(lat: number, lon: number, frp: number | null): Fire {
  return {
    lat,
    lon,
    frp,
    brightK: null,
    confidence: "nominal",
    acquiredAt: "2026-12-09T00:00:00Z",
    dayNight: "D",
    satellite: "N20",
  };
}

describe("bboxAround", () => {
  it("contiene el círculo y usa múltiplos de 0,5 grados", () => {
    const lat = 43.6532;
    const lon = -79.3832;
    const b = bboxAround(lat, lon, 300);
    const dLat = 300 / 111.195;
    const dLon = 300 / (111.195 * Math.cos((lat * Math.PI) / 180));
    expect(b.south).toBeLessThanOrEqual(lat - dLat);
    expect(b.north).toBeGreaterThanOrEqual(lat + dLat);
    expect(b.west).toBeLessThanOrEqual(lon - dLon);
    expect(b.east).toBeGreaterThanOrEqual(lon + dLon);
    for (const v of [b.west, b.south, b.east, b.north]) {
      expect(Math.abs(v % 0.5)).toBe(0);
    }
  });

  it("no se sale de los límites del planeta", () => {
    const b = bboxAround(89.5, 179.9, 500);
    expect(b.north).toBe(90);
    expect(b.east).toBe(180);
    expect(b.west).toBeGreaterThanOrEqual(-180);
    expect(b.south).toBeGreaterThanOrEqual(-90);
  });
});

describe("formatBbox", () => {
  it("escribe west,south,east,north", () => {
    expect(formatBbox({ west: -80.5, south: 43, east: -78.5, north: 44.5 })).toBe(
      "-80.5,43,-78.5,44.5",
    );
  });
});

describe("parseFirmsCsv", () => {
  it("lee una fila completa", () => {
    expect(parseFirmsCsv(`${HEADER}\n${row()}\n`)).toEqual([
      {
        lat: -33.5,
        lon: -70.7,
        frp: 37.55,
        brightK: 340.84,
        confidence: "nominal",
        acquiredAt: "2026-12-09T19:50:00Z",
        dayNight: "D",
        satellite: "N20",
      },
    ]);
  });

  it("solo encabezado: sin focos", () => {
    expect(parseFirmsCsv(`${HEADER}\n`)).toEqual([]);
  });

  it("lanza error si FIRMS devuelve texto que no es CSV", () => {
    expect(() => parseFirmsCsv("Invalid MAP_KEY.")).toThrow();
    expect(() => parseFirmsCsv("")).toThrow();
  });

  it("omite filas con coordenadas o fecha inválidas", () => {
    const text = [HEADER, row(), row("1950", "n", "abc"), row("1950", "n", "-33.5", "mañana")].join(
      "\n",
    );
    expect(parseFirmsCsv(text)).toHaveLength(1);
  });

  it("entiende horas como 3 (00:03) y 11:47", () => {
    const [a, b] = parseFirmsCsv([HEADER, row("3"), row("11:47")].join("\n"));
    expect(a.acquiredAt).toBe("2026-12-09T00:03:00Z");
    expect(b.acquiredAt).toBe("2026-12-09T11:47:00Z");
  });

  it("mapea la confianza de VIIRS", () => {
    const r = parseFirmsCsv([HEADER, row("1950", "l"), row("1950", "h"), row("1950", "x")].join("\n"));
    expect(r.map((f) => f.confidence)).toEqual(["low", "high", "unknown"]);
  });
});

describe("filterWithinRadius", () => {
  it("conserva los focos dentro del radio y descarta los de fuera", () => {
    const near = fire(0, 1, 5); // ~111 km
    const far = fire(0, 5, 5); // ~556 km
    expect(filterWithinRadius([near, far], 0, 0, 300)).toEqual([near]);
  });
});

describe("topByFrp", () => {
  it("ordena de mayor a menor, deja los null al final y respeta el límite", () => {
    const r = topByFrp([fire(0, 0, 5), fire(0, 0, null), fire(0, 0, 20), fire(0, 0, 10)], 3);
    expect(r.map((f) => f.frp)).toEqual([20, 10, 5]);
  });
});
describe("fireColor", () => {
  it("da un color distinto a cada nivel de confianza", () => {
    const colors = (["high", "nominal", "low", "unknown"] as const).map(fireColor);
    expect(new Set(colors).size).toBe(4);
  });
});