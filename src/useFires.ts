import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchText } from "./api";
import { bboxAround, filterWithinRadius, formatBbox, parseFirmsCsv } from "./firms";

export const FIRE_RADIUS_KM = 300;

export function useFires(lat: number, lon: number, enabled: boolean, days: number) {
  const bbox = formatBbox(bboxAround(lat, lon, FIRE_RADIUS_KM));

  const query = useQuery({
    queryKey: ["fires", bbox, days],
    queryFn: async ({ signal }) =>
      parseFirmsCsv(await fetchText(`/api/fires?bbox=${bbox}&days=${days}`, signal)),
    enabled,
    staleTime: 10 * 60_000,
    retry: 1,
  });

  // La consulta es una caja: aquí se recortan las esquinas al círculo de 300 km.
  const fires = useMemo(
    () => (query.data ? filterWithinRadius(query.data, lat, lon, FIRE_RADIUS_KM) : []),
    [query.data, lat, lon],
  );

  return { fires, loading: query.isLoading, error: query.error, fetching: query.isFetching };
}