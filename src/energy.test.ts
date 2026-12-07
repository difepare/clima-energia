import { describe, expect, it } from "vitest";
import { solarCapacityFactor, windCapacityFactor } from "./energy";

describe("solarCapacityFactor", () => {
  it("devuelve null si no hay dato", () => {
    expect(solarCapacityFactor(null)).toBeNull();
  });

  it("es 0 sin radiación y no admite valores negativos", () => {
    expect(solarCapacityFactor(0)).toBe(0);
    expect(solarCapacityFactor(-50)).toBe(0);
  });

  it("a 1000 W/m² produce el rendimiento global (0.8)", () => {
    expect(solarCapacityFactor(1000)).toBeCloseTo(0.8);
  });

  it("nunca supera el 100 %", () => {
    expect(solarCapacityFactor(5000)).toBe(1);
  });

  it("respeta un rendimiento personalizado", () => {
    expect(solarCapacityFactor(500, 1)).toBeCloseTo(0.5);
  });
});

describe("windCapacityFactor", () => {
  it("devuelve null si no hay dato", () => {
    expect(windCapacityFactor(null)).toBeNull();
  });

  it("no produce por debajo de la velocidad de arranque (3 m/s)", () => {
    expect(windCapacityFactor(0)).toBe(0);
    expect(windCapacityFactor(9)).toBe(0); // 2.5 m/s
  });

  it("se detiene por seguridad por encima de la velocidad de corte (25 m/s)", () => {
    expect(windCapacityFactor(100)).toBe(0); // 27.8 m/s
  });

  it("produce la potencia nominal entre 12 y 25 m/s", () => {
    expect(windCapacityFactor(60)).toBe(1); // 16.7 m/s
    expect(windCapacityFactor(85)).toBe(1); // 23.6 m/s
  });

  it("crece con el cubo de la velocidad entre arranque y nominal", () => {
    // 27 km/h = 7.5 m/s
    const expected = (7.5 ** 3 - 3 ** 3) / (12 ** 3 - 3 ** 3);
    expect(windCapacityFactor(27)).toBeCloseTo(expected, 6);
  });

  it("nunca decrece al aumentar el viento hasta la velocidad nominal", () => {
    let previous = 0;
    for (let kmh = 0; kmh <= 43; kmh++) {
      const value = windCapacityFactor(kmh) as number;
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it("siempre devuelve valores entre 0 y 1", () => {
    for (let kmh = 0; kmh <= 120; kmh += 5) {
      const value = windCapacityFactor(kmh) as number;
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});