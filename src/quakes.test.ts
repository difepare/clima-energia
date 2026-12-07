import { describe, expect, it } from "vitest";
import { depthColor, haversineKm, magnitudeRadius, timeAgo } from "./quakes";

describe("magnitudeRadius", () => {
  it("crece con la magnitud", () => {
    expect(magnitudeRadius(6)).toBeGreaterThan(magnitudeRadius(4));
    expect(magnitudeRadius(4)).toBeGreaterThan(magnitudeRadius(2.5));
  });
});

describe("depthColor", () => {
  it("distingue los cuatro rangos de profundidad", () => {
    const colors = [10, 50, 200, 500].map(depthColor);
    expect(new Set(colors).size).toBe(4);
  });

  it("los límites pertenecen al rango más profundo", () => {
    expect(depthColor(35)).toBe(depthColor(50));
    expect(depthColor(300)).toBe(depthColor(500));
  });
});

describe("haversineKm", () => {
  it("es 0 entre el mismo punto", () => {
    expect(haversineKm(43.65, -79.38, 43.65, -79.38)).toBe(0);
  });

  it("un grado de latitud son unos 111.19 km", () => {
    expect(haversineKm(0, 0, 1, 0)).toBeCloseTo(111.19, 1);
  });

  it("es simétrica", () => {
    const ab = haversineKm(43.65, -79.38, 4.71, -74.07);
    const ba = haversineKm(4.71, -74.07, 43.65, -79.38);
    expect(ab).toBeCloseTo(ba, 6);
  });
});

describe("timeAgo", () => {
  const now = 1_700_000_000_000;
  it("formatea minutos, horas y días", () => {
    expect(timeAgo(now - 5 * 60_000, now)).toBe("hace 5 min");
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe("hace 3 h");
    expect(timeAgo(now - 2 * 86_400_000, now)).toBe("hace 2 d");
  });

  it("nunca devuelve tiempos negativos", () => {
    expect(timeAgo(now + 60_000, now)).toBe("hace 0 min");
  });
});