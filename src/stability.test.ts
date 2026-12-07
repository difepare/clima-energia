import { describe, expect, it } from "vitest";
import { hourlyStability } from "./stability";

const fill = (n: number, value: number) => new Array<number>(n).fill(value);

describe("hourlyStability", () => {
  it("una serie constante es perfectamente estable", () => {
    const r = hourlyStability(fill(48, 0.5), fill(48, 0.5), fill(48, 1), 50);
    expect(r.belowPct).toBe(0);
    expect(r.maxStreakHours).toBe(0);
    expect(r.hourlyCv).toBeCloseTo(0);
    expect(r.batteryKwhPerKw).toBeCloseTo(0);
  });

  it("cuenta las horas críticas y la racha más larga", () => {
    const solar = [1, 0, 0, 0, 1, 0, 1];
    const r = hourlyStability(solar, fill(7, 0), fill(7, 1), 100, 0.1);
    expect(r.belowPct).toBeCloseTo((4 / 7) * 100, 6);
    expect(r.maxStreakHours).toBe(3);
  });

  it("un valor igual al umbral no cuenta como crítico", () => {
    const r = hourlyStability([0.1, 0.1], [0, 0], [1, 1], 100, 0.1);
    expect(r.belowPct).toBe(0);
  });

  it("dos fuentes opuestas se compensan: la mezcla 50/50 elimina la variabilidad", () => {
    const solar = [0, 0, 1, 1];
    const wind = [1, 1, 0, 0];
    const keys = [1, 1, 1, 1];
    const r = hourlyStability(solar, wind, keys, 50);
    expect(r.belowPct).toBe(0);
    expect(r.hourlyCv).toBeCloseTo(0);
    expect(r.batteryKwhPerKw).toBeCloseTo(0);
  });

  it("sin mezcla, la misma serie sí es variable y requiere batería", () => {
    const r = hourlyStability([0, 0, 1, 1], [1, 1, 0, 0], [1, 1, 1, 1], 100);
    expect(r.belowPct).toBe(50);
    expect(r.hourlyCv).toBeCloseTo(1);
    expect(r.batteryKwhPerKw).toBeCloseTo(1);
    expect(r.batteryHours).toBeCloseTo(2);
  });

  it("la batería ignora las diferencias entre meses (la estacionalidad no cuenta)", () => {
    const solar = [...fill(24, 0.2), ...fill(24, 0.8)];
    const keys = [...fill(24, 1), ...fill(24, 2)];
    const r = hourlyStability(solar, fill(48, 0), keys, 100);
    expect(r.batteryKwhPerKw).toBeCloseTo(0, 6);
    expect(r.hourlyCv).toBeCloseTo(0.6); // pero la variabilidad global sí existe
  });

  it("devuelve ceros con series vacías", () => {
    const r = hourlyStability([], [], [], 50);
    expect(r).toEqual({
      belowPct: 0,
      maxStreakHours: 0,
      hourlyCv: 0,
      batteryKwhPerKw: 0,
      batteryHours: 0,
    });
  });
});