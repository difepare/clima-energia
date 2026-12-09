import { describe, expect, it } from "vitest";
import { dailyErrors, maeBySky } from "./daily";

type P = { time: string; model: number; satellite: number };

// Un día de `total` horas; las horas 08–15 tienen luz con los valores dados.
function day(date: string, sat: number, model = sat, total = 24): P[] {
  return Array.from({ length: total }, (_, h) => {
    const sun = h >= 8 && h < 16;
    return {
      time: `${date}T${String(h).padStart(2, "0")}:00`,
      model: sun ? model : 0,
      satellite: sun ? sat : 0,
    };
  });
}

describe("dailyErrors", () => {
  it("devuelve lista vacía sin datos", () => {
    expect(dailyErrors([])).toEqual([]);
  });

  it("agrupa por día y cuenta solo horas con luz", () => {
    const r = dailyErrors([...day("2026-11-23", 400), ...day("2026-11-24", 400)]);
    expect(r.map((d) => d.date)).toEqual(["2026-11-23", "2026-11-24"]);
    expect(r[0].hours).toBe(8);
  });

  it("convierte W/m² horarios en kWh/m² del día", () => {
    const [d] = dailyErrors(day("2026-11-23", 500)); // 8 h × 500 W/m² = 4000 Wh/m²
    expect(d.satKwh).toBeCloseTo(4, 10);
  });

  it("diferencia relativa: modelo 10 % por encima del satélite", () => {
    const [d] = dailyErrors(day("2026-11-23", 400, 440));
    expect(d.biasPct).toBeCloseTo(10, 10);
    expect(d.modelKwh).toBeCloseTo(3.52, 10);
  });

  it("MAE del día", () => {
    const [d] = dailyErrors(day("2026-11-23", 400, 450));
    expect(d.mae).toBeCloseTo(50, 10);
  });

  it("no calcula % si el satélite suma cero", () => {
    const [d] = dailyErrors(day("2026-11-23", 0, 100));
    expect(d.biasPct).toBeNull();
  });

  it("clasifica el cielo relativo al mejor día completo", () => {
    const r = dailyErrors([
      ...day("2026-11-23", 500),
      ...day("2026-11-24", 300),
      ...day("2026-11-25", 100),
    ]);
    expect(r.map((d) => d.sky)).toEqual(["despejado", "parcial", "nublado"]);
  });

  it("marca incompleto el día con pocos pares y no lo usa como referencia", () => {
    const r = dailyErrors([...day("2026-11-23", 400), ...day("2026-11-24", 2000, 2000, 12)]);
    expect(r.map((d) => d.sky)).toEqual(["despejado", "incompleto"]);
  });
});

describe("maeBySky", () => {
  it("promedia el MAE ponderado por horas y omite incompletos", () => {
    const days = dailyErrors([
      ...day("2026-11-23", 500, 500), // despejado, MAE 0
      ...day("2026-11-24", 500, 560), // despejado, MAE 60
      ...day("2026-11-25", 100, 150), // nublado, MAE 50
      ...day("2026-11-26", 100, 900, 12), // incompleto
    ]);
    const r = maeBySky(days);
    expect(r.despejado).toBeCloseTo(30, 10);
    expect(r.nublado).toBeCloseTo(50, 10);
    expect(r.incompleto).toBeUndefined();
  });
});