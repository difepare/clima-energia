import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "./api";
import type { City, ForecastResponse } from "./types";

export function useCurrentWeather(city: City) {
  const query = useQuery({
    queryKey: ["current", city.latitude, city.longitude],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({
        latitude: String(city.latitude),
        longitude: String(city.longitude),
        current: "temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation",
        timezone: "auto",
      });
      return fetchJson<ForecastResponse>(
        `https://api.open-meteo.com/v1/forecast?${params}`,
        signal,
      );
    },
    staleTime: 5 * 60_000, // 5 min sin volver a pedir
  });

  return {
    data: query.data ?? null,
    error: query.error?.message ?? null,
    loading: query.isPending,
  };
}