import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, detectAlerts, runs, toHours, type AlertKind } from "./alerts";
import { WIND_CUT_OUT_MS, windCapacityFactor } from "./energy";
import type { HourlyPoint } from "./types";

const BASE_DATE = Date.UTC(2026, 11, 12); // 12 dic 2026, 00:00

function timeOf(i: number): string {
  const d = new Date(BASE_DATE + i * 3_600_000);
  return d.toISOString().slice(0, 16);
}

interface Sample {
  gti: number | null;
  wind: number | null; // km/h a 120 m
}

/** Serie horaria de `days` días: `f(día, hora)` da la radiación (W/m²) y el viento (km/h). */
function series(days: number, f: (day: number, hour: number) => Partial<Sample>): HourlyPoint[] {
  const pts: HourlyPoint[] = [];
  for (let i = 0; i < days * 24; i++) {
    const day = Math.floor(i / 24);
    const hour = i % 24;
    const s: Sample = { gti: 0, wind: 40, ...f(day, hour) };
    pts.push({
      time: timeOf(i),
      hour: timeOf(i).slice(5).replace("T", " "),
      ghi: s.gti,
      dni: null,
      wind10: null,
      wind120: s.wind,
      gti: s.gti,
    });
  }
  return pts;
}

const isDay = (h: number) => h >= 9 && h <= 16;
/** Día soleado y ventoso: no debe producir ninguna alerta. */
const good = (_: number, h: number): Partial<Sample> => ({ gti: isDay(h) ? 600 : 0, wind: 40 });
const kinds = (a: { kind: AlertKind }[]) => a.map((x) => x.kind);

describe("toHours", () => {
  it("combina según la mezcla", () => {
    const [h] = toHours(series(1, () => ({ gti: 500, wind: 40 })), 0.5);
    expect(h.combined).toBeCloseTo(0.5 * 0.4 + 0.5 * h.wind!, 10);
  });

  it("con mezcla solar pura no exige dato de viento", () => {
    const [h] = toHours(series(1, () => ({ gti: 500, wind: null })), 1);
    expect(h.combined).toBeCloseTo(0.4, 10);
  });

  it("con mezcla mixta, un dato faltante deja la combinada en null", () => {
    const [h] = toHours(series(1, () => ({ gti: 500, wind: null })), 0.5);
    expect(h.combined).toBeNull();
  });
});

describe("runs", () => {
  it("agrupa elementos consecutivos", () => {
    expect(runs([1, 1, 0, 1, 0, 0, 1, 1, 1], (x) => x === 1)).toEqual([
      [0, 1],
      [3, 3],
      [6, 8],
    ]);
  });
  it("lista vacía", () => {
    expect(runs([], () => true)).toEqual([]);
  });
});

describe("detectAlerts: sin falsas alarmas", () => {
  it("un buen día no produce alertas", () => {
    expect(detectAlerts(series(3, good))).toEqual([]);
  });

  it("la noche sola no es una alerta (mezcla 100 % solar)", () => {
    expect(detectAlerts(series(3, good), undefined, { mix: 1 })).toEqual([]);
  });

  it("el ocaso no cuenta como caída brusca", () => {
    const sunset = (_: number, h: number): Partial<Sample> => ({
      gti: { 15: 600, 16: 300, 17: 0 }[h] ?? (isDay(h) ? 600 : 0),
    });
    expect(kinds(detectAlerts(series(1, sunset), undefined, { mix: 1 }))).not.toContain(
      "CAIDA_BRUSCA",
    );
  });
});

describe("detectAlerts: baja producción", () => {
  const dull = (_: number, h: number): Partial<Sample> => ({ gti: isDay(h) ? 20 : 0, wind: 5 });

  it("un día entero oscuro y en calma: un solo episodio de severidad 2", () => {
    const a = detectAlerts(series(1, dull)).filter((x) => x.kind === "BAJA_PRODUCCION");
    expect(a).toHaveLength(1);
    expect(a[0].severity).toBe(2);
    expect(a[0].hours).toBe(8);
    expect(a[0].start).toBe("2026-12-12T09:00");
    expect(a[0].end).toBe("2026-12-12T16:00");
  });

  it("dos días seguidos: un solo episodio que cruza la noche, con severidad 3", () => {
    const a = detectAlerts(series(2, dull)).filter((x) => x.kind === "BAJA_PRODUCCION");
    expect(a).toHaveLength(1);
    expect(a[0].hours).toBe(16);
    expect(a[0].severity).toBe(3);
    expect(a[0].end).toBe("2026-12-13T16:00");
  });

  it("cinco horas de luz bajas no alcanzan el mínimo", () => {
    const short = (_: number, h: number): Partial<Sample> =>
      h >= 9 && h <= 13 ? { gti: 20, wind: 5 } : good(0, h);
    expect(kinds(detectAlerts(series(1, short)))).not.toContain("BAJA_PRODUCCION");
  });

  it("un dato faltante parte el tramo en dos y ninguno llega al mínimo", () => {
    const gap = (_: number, h: number): Partial<Sample> =>
      h === 12 ? { gti: null, wind: 5 } : dull(0, h);
    expect(kinds(detectAlerts(series(1, gap)))).not.toContain("BAJA_PRODUCCION");
  });

  it("una noche con viento entre dos días en calma parte el episodio en dos", () => {
    // Mezcla eólica: de noche el viento produce bien, así que no hubo 16 horas seguidas de baja producción.
    const f = (_: number, h: number): Partial<Sample> => ({ gti: 0, wind: isDay(h) ? 5 : 40 });
    const a = detectAlerts(series(2, f), undefined, { mix: 0 }).filter(
      (x) => x.kind === "BAJA_PRODUCCION",
    );
    expect(a).toHaveLength(2);
    expect(a[0].hours).toBe(8);
    expect(a[0].severity).toBe(2);
    expect(a[1].hours).toBe(8);
  });

  it("una noche en calma no parte el episodio (mezcla eólica)", () => {
    const f = (): Partial<Sample> => ({ gti: 0, wind: 5 });
    const a = detectAlerts(series(2, f), undefined, { mix: 0 }).filter(
      (x) => x.kind === "BAJA_PRODUCCION",
    );
    expect(a).toHaveLength(1);
    expect(a[0].hours).toBe(16);
    expect(a[0].severity).toBe(3);
  });

  it("`fromTime` descarta el pasado", () => {
    const pts = series(2, (d, h) => (d === 0 ? dull(0, h) : good(0, h)));
    expect(detectAlerts(pts, "2026-12-13T00:00")).toEqual([]);
    expect(kinds(detectAlerts(pts, "2026-12-12T00:00"))).toContain("BAJA_PRODUCCION");
  });
});

describe("detectAlerts: caídas bruscas", () => {
  it("una nube a mediodía (mezcla solar) es una caída", () => {
    const cloud = (_: number, h: number): Partial<Sample> => ({
      gti: h === 11 ? 800 : h === 12 ? 400 : h === 13 ? 100 : isDay(h) ? 800 : 0,
    });
    const a = detectAlerts(series(1, cloud), undefined, { mix: 1 }).filter(
      (x) => x.kind === "CAIDA_BRUSCA",
    );
    expect(a).toHaveLength(1);
    expect(a[0].severity).toBe(2);
  });

  it("el viento que cae de golpe de noche (mezcla eólica) es una caída", () => {
    const gust = (_: number, h: number): Partial<Sample> => ({ wind: h < 3 ? 60 : 5 });
    const a = detectAlerts(series(1, gust), undefined, { mix: 0 }).filter(
      (x) => x.kind === "CAIDA_BRUSCA",
    );
    expect(a.length).toBeGreaterThan(0);
    expect(a[0].start).toBe("2026-12-12T01:00");
  });
});

describe("detectAlerts: viento", () => {
  const at = (kmh: number) => detectAlerts(series(1, (_, h) => ({ wind: h === 5 ? kmh : 40 })));

  it("90 km/h (25 m/s) es viento de corte, severidad 3", () => {
    const a = at(90).filter((x) => x.kind === "VIENTO_DE_CORTE");
    expect(a).toHaveLength(1);
    expect(a[0].severity).toBe(3);
  });

  it("89 km/h aún no es corte, pero sí viento alto", () => {
    expect(kinds(at(89))).toContain("VIENTO_ALTO");
    expect(kinds(at(89))).not.toContain("VIENTO_DE_CORTE");
  });

  it("70 km/h (19,4 m/s) no alerta", () => {
    expect(kinds(at(70))).not.toContain("VIENTO_ALTO");
  });

  it("coincide con la curva de potencia: hay alerta de corte justo cuando la turbina se detiene", () => {
    for (let kmh = 80; kmh <= 100; kmh++) {
      const cutOut = (kmh / 3.6) >= WIND_CUT_OUT_MS;
      expect(windCapacityFactor(kmh) === 0).toBe(cutOut);
      expect(kinds(at(kmh)).includes("VIENTO_DE_CORTE")).toBe(cutOut);
    }
  });

  it("con mezcla 100 % solar no se evalúan alertas de viento", () => {
    const a = detectAlerts(series(1, () => ({ gti: 500, wind: 120 })), undefined, { mix: 1 });
    expect(kinds(a).filter((k) => k.startsWith("VIENTO"))).toEqual([]);
  });
});

describe("detectAlerts: sin sol ni viento", () => {
  it("cuatro horas de luz con ambos bajos: alerta de severidad 3", () => {
    const f = (_: number, h: number): Partial<Sample> =>
      h >= 10 && h <= 13 ? { gti: 20, wind: 5 } : good(0, h);
    const a = detectAlerts(series(1, f)).filter((x) => x.kind === "SIN_SOL_NI_VIENTO");
    expect(a).toHaveLength(1);
    expect(a[0].hours).toBe(4);
    expect(a[0].severity).toBe(3);
  });

  it("una noche ventosa entre dos días sin sol ni viento parte el episodio", () => {
    const f = (_: number, h: number): Partial<Sample> =>
      isDay(h) ? { gti: 20, wind: 5 } : { gti: 0, wind: 40 };
    const a = detectAlerts(series(2, f)).filter((x) => x.kind === "SIN_SOL_NI_VIENTO");
    expect(a).toHaveLength(2);
    expect(a[0].hours).toBe(8);
  });

  it("no existe con mezcla pura: solo hay una fuente", () => {
    const f = (_: number, h: number): Partial<Sample> =>
      h >= 10 && h <= 13 ? { gti: 20, wind: 5 } : good(0, h);
    expect(kinds(detectAlerts(series(1, f), undefined, { mix: 1 }))).not.toContain(
      "SIN_SOL_NI_VIENTO",
    );
    expect(kinds(detectAlerts(series(1, f), undefined, { mix: 0 }))).not.toContain(
      "SIN_SOL_NI_VIENTO",
    );
  });
});

describe("detectAlerts: orden y configuración", () => {
  it("ordena por severidad descendente y luego por hora", () => {
    const f = (_: number, h: number): Partial<Sample> =>
      h === 4 ? { wind: 100 } : isDay(h) ? { gti: 20, wind: 5 } : { gti: 0, wind: 40 };
    const a = detectAlerts(series(1, f));
    const sev = a.map((x) => x.severity);
    expect(sev).toEqual([...sev].sort((x, y) => y - x));
    expect(a[0].severity).toBe(3);
  });

  it("los umbrales se pueden cambiar sin tocar la lógica", () => {
    const f = (_: number, h: number): Partial<Sample> => ({ gti: isDay(h) ? 20 : 0, wind: 5 });
    const strict = detectAlerts(series(1, f), undefined, { lowDaylightHours: 9 });
    expect(kinds(strict)).not.toContain("BAJA_PRODUCCION");
    expect(DEFAULT_CONFIG.lowDaylightHours).toBe(6);
  });
});