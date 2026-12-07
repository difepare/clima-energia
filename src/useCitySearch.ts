import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "./api";
import type { GeoResult } from "./types";

const EMPTY: GeoResult[] = [];

export function useCitySearch(query: string, onlyAmericas: boolean) {
  const q = query.trim();
  const enabled = q.length >= 3; // con menos letras la API no da resultados útiles

  const result = useQuery({
    queryKey: ["geocoding", q.toLowerCase(), onlyAmericas],
    enabled,
    staleTime: 24 * 60 * 60_000, // los nombres de ciudades no cambian
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        name: q,
        count: onlyAmericas ? "30" : "10",
        language: "es",
        format: "json",
      });
      const data = await fetchJson<{ results?: GeoResult[] }>(
        `https://geocoding-api.open-meteo.com/v1/search?${params}`,
        signal,
      );
      // Si no hay coincidencias, la API puede omitir "results".
      const list = data.results ?? [];
      const filtered = onlyAmericas
        ? list.filter((r) => r.timezone?.startsWith("America/"))
        : list;
      return filtered.slice(0, 8);
    },
  });

  return {
    results: enabled ? (result.data ?? EMPTY) : EMPTY,
    loading: enabled && result.isFetching,
    error: enabled ? (result.error?.message ?? null) : null,
  };
}