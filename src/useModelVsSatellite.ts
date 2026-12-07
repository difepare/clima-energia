import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "./api";
import { pairByTime } from "./validation";
import type { City, RadiationPair, RadiationResponse } from "./types";

const EMPTY: RadiationPair[] = [];

export function useModelVsSatellite(city: City, days: number) {
  const query = useQuery({
    queryKey: ["model-vs-satellite", city.latitude, city.longitude, days],
    staleTime: 10 * 60_000,
    queryFn: async ({ signal }) => {
      const base = {
        latitude: String(city.latitude),
        longitude: String(city.longitude),
        hourly: "shortwave_radiation",
        past_days: String(days),
        forecast_days: "1",
        timezone: "auto",
      };
      const modelParams = new URLSearchParams(base);
      const satParams = new URLSearchParams({ ...base, models: "satellite_radiation_seamless" });

      const [model, sat] = await Promise.all([
        fetchJson<RadiationResponse>(`https://api.open-meteo.com/v1/forecast?${modelParams}`, signal),
        fetchJson<RadiationResponse>(
          `https://satellite-api.open-meteo.com/v1/archive?${satParams}`,
          signal,
        ),
      ]);

      return pairByTime(
        model.hourly.time,
        model.hourly.shortwave_radiation,
        sat.hourly.time,
        sat.hourly.shortwave_radiation,
      );
    },
    // Al cambiar el periodo conservamos los datos, pero nunca los de otra ciudad.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === city.latitude &&
      previousQuery?.queryKey[2] === city.longitude
        ? previousData
        : undefined,
  });

  return {
    pairs: query.data ?? EMPTY,
    loading: query.isPending,
    fetching: query.isFetching,
    error: query.error?.message ?? null,
  };
}