export interface CurrentWeather {
  time: string;
  temperature_2m: number;
  relative_humidity_2m: number;
  wind_speed_10m: number;
  shortwave_radiation: number;
}

export interface ForecastResponse {
  current: CurrentWeather;
  current_units: Record<keyof CurrentWeather, string>;
}

export interface City {
  name: string;
  latitude: number;
  longitude: number;
}
export interface HourlyResponse {
  hourly: {
    time: string[];
    shortwave_radiation: (number | null)[];
    direct_normal_irradiance: (number | null)[];
    wind_speed_10m: (number | null)[];
    wind_speed_120m: (number | null)[];
    global_tilted_irradiance: (number | null)[];
  };
}

export interface HourlyPoint {
  time: string;
  hour: string;
  ghi: number | null;
  dni: number | null;
  wind10: number | null;
  wind120: number | null;
  gti: number | null;
}
export interface GeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  timezone?: string;
}
export interface ArchiveResponse {
  hourly: {
    time: string[];
    global_tilted_irradiance: (number | null)[];
    wind_speed_100m: (number | null)[];
  };
}

export interface MonthlyEnergy {
  label: string;
  solar: number; // kWh por kW instalado, promedio diario del mes
  wind: number;
}
export interface HourlySeries {
  solar: number[]; // factor de capacidad 0 a 1, una entrada por hora
  wind: number[];
  monthKey: number[]; // año × 12 + mes, para agrupar por mes calendario
}
export interface UsgsFeature {
  id: string;
  properties: {
    mag: number | null;
    place: string | null;
    time: number; // milisegundos desde 1970
    url: string;
    tsunami: number; // 0 o 1
  };
  geometry: { coordinates: [number, number, number] }; // longitud, latitud, profundidad (km)
}

export interface UsgsResponse {
  features: UsgsFeature[];
}

export interface Quake {
  id: string;
  mag: number;
  place: string;
  time: number;
  url: string;
  lat: number;
  lon: number;
  depthKm: number;
  tsunami: boolean;
}
export interface RadiationResponse {
  hourly: {
    time: string[];
    shortwave_radiation: (number | null)[];
  };
}

export interface RadiationPair {
  time: string;
  hour: string;
  model: number; // W/m², del pronóstico
  satellite: number; // W/m², derivada de satélite
}