import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "./api";
import type { ArchiveResponse, City, HourlySeries, MonthlyEnergy } from "./types";
import { solarCapacityFactor, windCapacityFactor } from "./energy";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const EMPTY: MonthlyEnergy[] = []; // referencia estable para los useMemo del panel

export function useClimatology(city: City, tilt: number, enabled: boolean, years = 3) {
  const query = useQuery({
    queryKey: ["climatology", city.latitude, city.longitude, tilt, years],
    enabled,
    staleTime: Infinity, // el pasado no cambia
    gcTime: 60 * 60_000, // lo conservamos 1 hora en memoria
    queryFn: async ({ signal }) => {
      const endYear = new Date().getFullYear() - 1;
      const params = new URLSearchParams({
        latitude: String(city.latitude),
        longitude: String(city.longitude),
        start_date: `${endYear - years + 1}-01-01`,
        end_date: `${endYear}-12-31`,
        hourly: "global_tilted_irradiance,wind_speed_100m",
        tilt: String(tilt),
        azimuth: String(city.latitude >= 0 ? 0 : 180),
        timezone: "auto",
      });
      const { hourly } = await fetchJson<ArchiveResponse>(
        `https://archive-api.open-meteo.com/v1/archive?${params}`,
        signal,
      );

      const sums = Array.from({ length: 12 }, () => ({ solar: 0, wind: 0, n: 0 }));
      const series: HourlySeries = { solar: [], wind: [], monthKey: [] };

      hourly.time.forEach((t, i) => {
        const s = solarCapacityFactor(hourly.global_tilted_irradiance[i]);
        const w = windCapacityFactor(hourly.wind_speed_100m[i]);
        if (s === null || w === null) return;
        const month = Number(t.slice(5, 7)) - 1;
        sums[month].solar += s;
        sums[month].wind += w;
        sums[month].n += 1;
        series.solar.push(s);
        series.wind.push(w);
        series.monthKey.push(Number(t.slice(0, 4)) * 12 + month);
      });

      const monthly: MonthlyEnergy[] = sums.map((s, i) => ({
        label: MONTHS[i],
        solar: s.n ? (s.solar / s.n) * 24 : 0,
        wind: s.n ? (s.wind / s.n) * 24 : 0,
      }));

      return { monthly, series };
    },
  });

  return {
    monthly: query.data?.monthly ?? EMPTY,
    series: query.data?.series ?? null,
    loading: query.isLoading,
    error: query.error?.message ?? null,
  };
}