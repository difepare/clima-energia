import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchJson } from "./api";
import type { Quake, UsgsResponse } from "./types";

const LIMIT = 2000;
const EMPTY: Quake[] = [];

export function useEarthquakes(days: number, minMagnitude: number) {
  const query = useQuery({
    queryKey: ["quakes", days, minMagnitude],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        format: "geojson",
        starttime: new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 19),
        minmagnitude: String(minMagnitude),
        minlatitude: "-57",
        maxlatitude: "72",
        minlongitude: "-170",
        maxlongitude: "-30",
        orderby: "time",
        limit: String(LIMIT),
      });
      const data = await fetchJson<UsgsResponse>(
        `https://earthquake.usgs.gov/fdsnws/event/1/query?${params}`,
        signal,
      );

      const quakes = data.features.flatMap((f): Quake[] => {
        const mag = f.properties.mag;
        if (mag === null) return [];
        const [lon, lat, depthKm] = f.geometry.coordinates;
        return [
          {
            id: f.id,
            mag,
            place: f.properties.place ?? "Ubicación desconocida",
            time: f.properties.time,
            url: f.properties.url,
            lon,
            lat,
            depthKm,
            tsunami: f.properties.tsunami === 1,
          },
        ];
      });

      return { quakes, truncated: data.features.length >= LIMIT };
    },
    staleTime: 2 * 60_000,
    refetchInterval: 5 * 60_000, // se actualiza solo cada 5 minutos
    placeholderData: keepPreviousData,
  });

  return {
    quakes: query.data?.quakes ?? EMPTY,
    truncated: query.data?.truncated ?? false,
    updatedAt: query.dataUpdatedAt,
    loading: query.isPending,
    fetching: query.isFetching,
    error: query.error?.message ?? null,
  };
}