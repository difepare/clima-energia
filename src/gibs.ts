export interface GibsLayer {
  id: string;
  label: string;
  matrixSet: string;
  maxNativeZoom: number;
  ext: "jpg" | "png";
  endDate?: string; // último día (UTC) con imágenes; sin valor = sigue activa
}

// Orden: primero las que seguirán activas (VIIRS NOAA-20 y NOAA-21), luego Aqua (se apagará
// pronto) y, al final, las que ya terminaron.
export const GIBS_LAYERS: readonly GibsLayer[] = [
  {
    id: "VIIRS_NOAA20_CorrectedReflectance_TrueColor",
    label: "NOAA-20 / VIIRS (color real)",
    matrixSet: "GoogleMapsCompatible_Level9",
    maxNativeZoom: 9,
    ext: "jpg",
  },
  {
    id: "VIIRS_NOAA21_CorrectedReflectance_TrueColor",
    label: "NOAA-21 / VIIRS (color real)",
    matrixSet: "GoogleMapsCompatible_Level9",
    maxNativeZoom: 9,
    ext: "jpg",
  },
    {
    id: "MODIS_Aqua_CorrectedReflectance_TrueColor",
    label: "Aqua / MODIS (color real)",
    matrixSet: "GoogleMapsCompatible_Level9",
    maxNativeZoom: 9,
    ext: "jpg",
  },
  
  {
    id: "MODIS_Terra_CorrectedReflectance_TrueColor",
    label: "Terra / MODIS (color real)",
    matrixSet: "GoogleMapsCompatible_Level9",
    maxNativeZoom: 9,
    ext: "jpg",
    endDate: "2026-11-30",
  },
  {
    id: "VIIRS_SNPP_CorrectedReflectance_TrueColor",
    label: "Suomi NPP / VIIRS (color real)",
    matrixSet: "GoogleMapsCompatible_Level9",
    maxNativeZoom: 9,
    ext: "jpg",
    endDate: "2026-10-31",
  },
];

// Plantilla para Leaflet: {z}/{y}/{x} = TileMatrix/TileRow/TileCol de GIBS.
export function gibsTileUrl(layer: GibsLayer, date: string): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer.id}/default/${date}/${layer.matrixSet}/{z}/{y}/{x}.${layer.ext}`;
}

export function isLayerAvailable(layer: GibsLayer, date: string): boolean {
  return layer.endDate === undefined || date <= layer.endDate; // ISO: se comparan como texto
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10); // día UTC, como usa GIBS
}

export function daysAgoUtc(now: Date, days: number): string {
  return toIsoDate(new Date(now.getTime() - days * 86_400_000));
}

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && toIsoDate(d) === s;
}