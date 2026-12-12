# Climate & Energy · Americas

![ci](https://github.com/difepare/clima-energia/actions/workflows/ci.yml/badge.svg)

A React + TypeScript dashboard that turns free, open weather data into renewable-energy insight for any city in the Americas: solar and wind potential, seasonality, hourly stability, and an honest comparison between a numerical weather model and satellite-derived radiation.

**Live demo:** https://clima-energia.vercel.app/

![Climate & Energy dashboard](docs/captura.png)


> Spanish version: [README.md](README.md)

## What it does

- **Current weather and forecast** for a default city (Toronto) or any city in the Americas, with search, presets and the last city remembered in `localStorage`.
- **Solar and wind capacity factors** from hourly forecasts: plane-of-array irradiance for an adjustable panel tilt (hemisphere-aware azimuth) and a generic wind-turbine power curve (cut-in 3 m/s, rated 12 m/s, cut-out 25 m/s).
- **Solar/wind mix slider** with a daily kWh-per-installed-kW table.
- **Historical seasonality** (last three complete years, ERA5 reanalysis): monthly capacity factors, coefficient of variation, best solar/wind mix.
- **Hourly stability metrics:** share of hours below 10% of capacity, longest low-production streak, hourly variability, and a minimal theoretical battery size with autonomy in hours.
- **Earthquake map (USGS):** events from the last 1, 7 or 30 days across the Americas, sized by magnitude, coloured by depth, with a 300 km circle around the selected city. Loaded on demand (code-splitting).
- **Model vs. satellite:** compares hourly global radiation from the Open-Meteo model with its satellite-derived estimate (GOES-19 over the Americas), reporting bias, MAE, RMSE and correlation, plus an error-by-day table with a relative sky classification.
- **Satellite imagery (NASA GIBS):** click a day in the error table to see that day's true-colour imagery (VIIRS NOAA-20/21, MODIS Aqua) over the selected city and check by eye what the sky was doing.
- **Heat detections (NASA FIRMS):** optional layer of VIIRS (NOAA-20) thermal detections from the last 1–3 UTC days, with a count within 300 km of the selected city. A small serverless function keeps the FIRMS key on the server; responses are cached for 15 minutes.

## Findings from the model-vs-satellite comparison

A 14-day window in late November and early December 2026, daylight hours only. Neither series is a ground measurement: this is a contrast between a numerical model and a satellite-derived estimate.

| City | Bias | MAE / mean | RMSE / mean | r |
|---|---|---|---|---|
| Phoenix | −0.7 % | 10 % | 17 % | 0.946 |
| Los Vilos | +3.4 % | 20 % | 27 % | 0.917 |
| Toronto | +9.9 % | 35 % | 47 % | 0.837 |

MAE (W/m²) by sky type, where "sky" is relative to the sunniest day of the period and is **not** a real clear-sky index:

| City | Clear | Partly cloudy | Cloudy |
|---|---|---|---|
| Phoenix | 27 (12 days) | 133 (1 day) | 94 (1 day) |
| Los Vilos | 56 (4 days) | 99 (11 days) | – |
| Toronto | 38 (3 days) | 59 (7 days) | 66 (5 days) |

**Cautious reading**

- Agreement tends to be best under clear skies and worse otherwise, but the sample is small and covers one season.
- The sign of the error is not constant: depending on city and day, the model sits above or below the satellite estimate. One cloudy day in Toronto explained roughly 60 % of the excess in one 8-day window, so bias figures from short windows are unstable.
- **Daily totals agree much better than hourly values.** Some days show a ±2 % daily difference alongside an hourly MAE of 75–120 W/m², because hourly errors cancel within the day. Either source can support daily energy estimates; hour-by-hour operation (storage, dispatch) is more sensitive to the error.

### Checking the table against the imagery

For five days with notable differences (or a clear reference), I compared the error table with NASA GIBS true-colour imagery. Each image is one polar-orbiting pass, so it is a snapshot and not the whole day; days are UTC in the map and local in the table.

| City / day | Daily difference (model vs. satellite estimate) | What the imagery shows |
|---|---|---|
| Toronto, 26 Nov | +70 % | Thick overcast over the city (Terra) |
| Toronto, 27 Nov | −80 % | Thick overcast over the city (NOAA-20) |
| Toronto, 1 Dec | +69 % | City at the edge of a cloud band (NOAA-20) |
| Phoenix, 26 Nov | −1 % | Clear sky (Terra) |
| Phoenix, 4 Dec | −27 % | City at the edge of a large cloud mass (NOAA-20) |

**Reading:** the days with the largest differences are the ones where the city was under, or at the edge of, cloud, while the clear day agrees closely. The sign is not consistent (the model is above the satellite estimate on some days and below on others), which fits timing or position errors in where cloud bands are, in either source, better than a one-directional "the model misses clouds". On 27 Nov the imagery shows thick overcast while the satellite-derived estimate is the higher of the two, so the satellite estimate is not automatically the reference. This is five cases and one snapshot per day: an observation, not a result.

## Data sources and attribution

| Data | Source | Notes |
|---|---|---|
| Forecast, geocoding | [Open-Meteo](https://open-meteo.com/) | Free API, non-commercial use, CC BY 4.0 attribution |
| Historical archive | Open-Meteo archive (ERA5, Copernicus / ECMWF) | Hourly 100 m wind and tilted irradiance |
| Satellite radiation | Open-Meteo satellite API (GOES-19 for the Americas) | Used for validation only |
| Earthquakes | [USGS FDSN event service](https://earthquake.usgs.gov/fdsnws/event/1/) | M2.5+ catalogue completeness is best in the US; use M4.5+ to compare regions |
| Map tiles | © OpenStreetMap contributors | Light usage only, per the tile usage policy |
| Heat detections | [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) (VIIRS NOAA-20, near real time) | Thermal anomalies, not confirmed wildfires; needs a free MAP_KEY on the server |
| Satellite imagery | [NASA GIBS](https://www.earthdata.nasa.gov/gibs) (WMTS tiles) | Daily true-colour mosaics: VIIRS NOAA-20/21, MODIS Aqua, and Terra up to 30 Nov 2026 |

Open-Meteo's free tier is for non-commercial use. Any commercial use of this project would require a paid Open-Meteo plan.

## Models and assumptions

- Solar capacity factor = irradiance / 1000 × performance ratio (0.8), clamped to 0–1.
- Wind capacity factor: generic power curve, cubic between cut-in and rated speed.
- Default tilt equals the absolute latitude; azimuth is 0 (south) in the northern hemisphere and 180 (north) in the southern one.
- The minimal battery assumes a constant load equal to the monthly mean production. It is a theoretical lower bound, not a sizing recommendation.
- No losses from shading, soiling, temperature, wake effects or grid constraints are modelled.

## Tech stack

React 19 · TypeScript · Vite · TanStack Query v5 · Recharts · react-leaflet / Leaflet · Vitest · ESLint · deployed on Vercel.

## Run it locally

```bash
git clone https://github.com/difepare/clima-energia.git
cd clima-energia
npm install
npm run dev        # http://localhost:5173
```

To see the heat-detection layer locally, request a free key at [FIRMS](https://firms.modaps.eosdis.nasa.gov/api/map_key/) and put it in a git-ignored `.env.local`:

```
FIRMS_MAP_KEY=your_key
```

The key has no `VITE_` prefix on purpose, so it is never bundled into the browser code. In development a Vite proxy reads it; in production the Vercel function `api/fires.ts` reads the same variable from the project settings.

```bash
npm run lint       # ESLint (including react-hooks rules)
npm run test:run   # 65 unit tests
npm run build      # type-check + production build
```

## Project structure

```
api/
  fires.ts               Vercel function: validated, cached proxy for FIRMS (key stays server-side)
src/
  api.ts                 fetchJson helper (AbortSignal support)
  types.ts               shared types
  energy.ts              solar and wind capacity factors (pure)
  stability.ts           hourly stability metrics (pure)
  quakes.ts              magnitude/depth styling, distance, time-ago (pure)
  validation.ts          bias, MAE, RMSE, correlation (pure)
  daily.ts               per-day error and sky classification (pure)
  gibs.ts                NASA GIBS tile URLs and layer availability (pure)
  firms.ts               FIRMS CSV parser, bounding box, radius filter (pure)
  use*.ts                data hooks (TanStack Query)
  App.tsx                layout and state
  EnergyPanel.tsx, HourlyCharts.tsx, ClimatologyPanel.tsx,
  ValidationPanel.tsx, CloudPanel.tsx, FireLayer.tsx, QuakePanel.tsx, CitySearch.tsx
```

## Design decisions

- **Pure functions for all the maths**, kept apart from React and covered by unit tests. The tests caught a real edge case (empty series producing `NaN`).
- **TanStack Query** for caching, cancellation and deduplication. Historical data uses `staleTime: Infinity`, since the past does not change.
- **Debounced inputs** (tilt slider, city search) and `AbortController` to avoid wasted requests.
- **Lazy-loaded map** so the main bundle does not pay for Leaflet.
- **API key kept server-side.** The function accepts only whitelisted sources, 1–3 days and a bounded area, so it cannot be used as an open proxy against the key's quota, and it never forwards upstream error text.
- **Honest labelling**: every comparison states what it is not (a ground measurement, a real clear-sky index) and what the sample can and cannot support.

## Limitations

- Capacity factors use generic curves; real projects need site-specific equipment data and losses.
- The model-vs-satellite comparison covers 14 days, three cities and one season.
- The USGS catalogue is not equally complete across countries at low magnitudes.
- The Open-Meteo free tier is non-commercial and rate-limited.
- Satellite imagery is one polar-orbiting pass per day. Terra stopped collecting new science data on 1 December 2026 and Suomi NPP data delivery ended in early November, so those layers are limited by date in the app; Aqua is expected to be retired soon, which is why NOAA-20/21 come first.
- FIRMS counts are detections, not unique fires: the same fire seen on two passes counts twice. Thermal detections also include agricultural burns and industrial heat sources (a December check near Toronto returned a handful of low-power detections that are probably industrial, not wildfires). The layer is independent of the imagery day selected above.

## Possible next steps

- Uncertainty band on the energy estimate, derived from the observed model-vs-satellite error.
- Longer comparison windows and a proper clear-sky index.
- Operational alerts on the hourly forecast: sharp production drops, long low-production streaks, wind above turbine cut-out.

## License

MIT. See [LICENSE](LICENSE). Data remain under the licences of their providers (see above).