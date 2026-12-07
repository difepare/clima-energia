import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "./api";
import type { City, HourlyPoint, HourlyResponse } from "./types";

export function useHourlyForecast(city: City, tilt: number) {
  const query = useQuery({
    queryKey: ["hourly", city.latitude, city.longitude, tilt],
    queryFn: async ({ signal }): Promise<HourlyPoint[]> => {
      const params = new URLSearchParams({
        latitude: String(city.latitude),
        longitude: String(city.longitude),
        hourly:
          "shortwave_radiation,direct_normal_irradiance,global_tilted_irradiance,wind_speed_10m,wind_speed_120m",
        tilt: String(tilt),
        azimuth: String(city.latitude >= 0 ? 0 : 180),
        past_days: "1",
        forecast_days: "3",
        timezone: "auto",
      });
      const { hourly } = await fetchJson<HourlyResponse>(
        `https://api.open-meteo.com/v1/forecast?${params}`,
        signal,
      );
      return hourly.time.map((t, i) => ({
        time: t,
        hour: t.slice(5, 16).replace("T", " "),
        ghi: hourly.shortwave_radiation[i],
        dni: hourly.direct_normal_irradiance[i],
        gti: hourly.global_tilted_irradiance[i],
        wind10: hourly.wind_speed_10m[i],
        wind120: hourly.wind_speed_120m[i],
      }));
    },
    staleTime: 10 * 60_000,
    // Al mover la inclinación conservamos los datos anteriores mientras llegan los nuevos,
    // pero SOLO si la ciudad es la misma: nunca mostramos datos de otra ciudad.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === city.latitude &&
      previousQuery?.queryKey[2] === city.longitude
        ? previousData
        : undefined,
  });

  return {
    points: query.data ?? [],
    error: query.error?.message ?? null,
    loading: query.isPending,
    fetching: query.isFetching,
  };
}