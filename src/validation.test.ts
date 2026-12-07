import { describe, expect, it } from "vitest";
import { compareSeries, pairByTime } from "./validation";

describe("compareSeries", () => {
  it("series idénticas: error 0 y correlación 1", () => {
    const s = compareSeries([100, 200, 300], [100, 200, 300])!;
    expect(s.mbe).toBeCloseTo(0);
    expect(s.mae).toBeCloseTo(0);
    expect(s.rmse).toBeCloseTo(0);
    expect(s.r).toBeCloseTo(1);
  });

  it("un desfase constante se refleja en el sesgo y no en la correlación", () => {
    const s = compareSeries([110, 210, 310], [100, 200, 300])!;
    expect(s.mbe).toBeCloseTo(10);
    expect(s.mae).toBeCloseTo(10);
    expect(s.rmse).toBeCloseTo(10);
    expect(s.r).toBeCloseTo(1);
  });

  it("sesgo negativo si el modelo da menos que la referencia", () => {
    const s = compareSeries([90, 190], [100, 200])!;
    expect(s.mbe).toBeCloseTo(-10);
  });

  it("el sesgo relativo se mide contra la media de la referencia", () => {
    const s = compareSeries([115, 215], [100, 200])!; // media de referencia 150
    expect(s.rmbePct).toBeCloseTo(10);
  });

  it("ignora las horas sin luz", () => {
    const s = compareSeries([0, 0, 100, 200], [0, 2, 100, 200])!;
    expect(s.n).toBe(2);
  });

  it("devuelve null con menos de 2 horas válidas", () => {
    expect(compareSeries([0, 100], [0, 100])).toBeNull();
  });

  it("correlación -1 con series opuestas", () => {
    const s = compareSeries([300, 200, 100], [100, 200, 300])!;
    expect(s.r).toBeCloseTo(-1);
    expect(s.mbe).toBeCloseTo(0);
  });
});

describe("pairByTime", () => {
  const modelTime = ["2026-12-07T10:00", "2026-12-07T11:00", "2026-12-07T12:00"];

  it("empareja por hora aunque las series tengan longitudes distintas", () => {
    const pairs = pairByTime(
      modelTime,
      [100, 200, 300],
      ["2026-12-07T11:00", "2026-12-07T12:00"],
      [190, 310],
    );
    expect(pairs).toHaveLength(2);
    expect(pairs[0].model).toBe(200);
    expect(pairs[0].satellite).toBe(190);
  });

  it("descarta las horas con datos nulos", () => {
    const pairs = pairByTime(
      modelTime,
      [100, 200, 300],
      ["2026-12-07T11:00", "2026-12-07T12:00"],
      [null, 310],
    );
    expect(pairs).toHaveLength(1);
    expect(pairs[0].time).toBe("2026-12-07T12:00");
  });
});