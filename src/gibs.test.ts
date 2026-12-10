import { describe, expect, it } from "vitest";
import {
  GIBS_LAYERS,
  daysAgoUtc,
  gibsTileUrl,
  isIsoDate,
  isLayerAvailable,
} from "./gibs";

function byId(id: string) {
  const layer = GIBS_LAYERS.find((l) => l.id === id);
  if (!layer) throw new Error(`Capa no encontrada: ${id}`);
  return layer;
}

describe("gibsTileUrl", () => {
  it("arma la plantilla REST de EPSG:3857 con z/y/x", () => {
    expect(gibsTileUrl(byId("MODIS_Aqua_CorrectedReflectance_TrueColor"), "2026-12-07")).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Aqua_CorrectedReflectance_TrueColor/default/2026-12-07/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
    );
  });

  it("todas las capas incluyen su id, su matriz y su extensión", () => {
    for (const l of GIBS_LAYERS) {
      const url = gibsTileUrl(l, "2026-12-07");
      expect(url).toContain(`/${l.id}/`);
      expect(url).toContain(`/${l.matrixSet}/`);
      expect(url.endsWith(`.${l.ext}`)).toBe(true);
    }
  });
});

describe("isLayerAvailable", () => {
  it("Terra deja de tener imágenes después del 30 de noviembre de 2026", () => {
    const terra = byId("MODIS_Terra_CorrectedReflectance_TrueColor");
    expect(isLayerAvailable(terra, "2026-11-30")).toBe(true);
    expect(isLayerAvailable(terra, "2026-12-01")).toBe(false);
  });

  it("una capa sin fecha final siempre está disponible", () => {
    expect(isLayerAvailable(byId("MODIS_Aqua_CorrectedReflectance_TrueColor"), "2030-01-01")).toBe(
      true,
    );
  });
});

describe("daysAgoUtc", () => {
  it("resta días en UTC", () => {
    expect(daysAgoUtc(new Date("2026-12-10T03:00:00Z"), 1)).toBe("2026-12-09");
    expect(daysAgoUtc(new Date("2026-12-10T03:00:00Z"), 0)).toBe("2026-12-10");
  });

  it("cruza el fin de mes", () => {
    expect(daysAgoUtc(new Date("2026-12-01T12:00:00Z"), 1)).toBe("2026-11-30");
  });
});

describe("isIsoDate", () => {
  it("acepta fechas válidas, incluido el 29 de febrero bisiesto", () => {
    expect(isIsoDate("2026-12-07")).toBe(true);
    expect(isIsoDate("2024-02-29")).toBe(true);
  });

  it("rechaza formatos raros y fechas imposibles", () => {
    for (const s of ["", "hello", "2026-2-3", "07-12-2026", "2026-13-01", "2026-02-30"]) {
      expect(isIsoDate(s)).toBe(false);
    }
  });
});