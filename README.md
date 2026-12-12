# Clima y energía · América

![ci](https://github.com/difepare/clima-energia/actions/workflows/ci.yml/badge.svg)

Panel web en React + TypeScript que convierte datos meteorológicos abiertos y gratuitos en información sobre energía renovable para cualquier ciudad de América: potencial solar y eólico, estacionalidad, estabilidad hora a hora y una comparación honesta entre un modelo meteorológico y la radiación estimada por satélite.

**Demo:** https://clima-energia.vercel.app/

![Captura del panel](docs/captura.png)

> English version: [README.en.md](README.en.md)

## Qué hace

- **Clima actual y pronóstico** de una ciudad por defecto (Toronto) o de cualquiera de América, con buscador, accesos rápidos y recuerdo de la última ciudad en `localStorage`.
- **Factores de capacidad solar y eólico** a partir del pronóstico horario: irradiancia en el plano del panel para una inclinación ajustable (azimut según el hemisferio) y una curva de potencia genérica de aerogenerador (arranque 3 m/s, nominal 12 m/s, corte 25 m/s).
- **Deslizador de mezcla solar/eólica** con una tabla diaria de kWh por kW instalado.
- **Estacionalidad histórica** (últimos tres años completos, reanálisis ERA5): factores de capacidad mensuales, coeficiente de variación y mejor mezcla solar/eólica.
- **Métricas de estabilidad hora a hora:** porcentaje de horas por debajo del 10 % de la capacidad, racha más larga de baja producción, variabilidad horaria y tamaño mínimo teórico de batería con su autonomía en horas.
- **Mapa de sismos (USGS):** eventos del último día, 7 o 30 días en América, con tamaño según la magnitud, color según la profundidad y un círculo de 300 km alrededor de la ciudad. Se carga bajo demanda (code-splitting).
- **Modelo vs. satélite:** compara la radiación global horaria del modelo de Open-Meteo con su estimación derivada de satélite (GOES-19 sobre América) y reporta sesgo, MAE, RMSE y correlación, además de una tabla de error por día con una clasificación relativa del cielo.
- **Imágenes de satélite (NASA GIBS):** al hacer clic en un día de la tabla de error se ve la imagen de color real de ese día (VIIRS NOAA-20/21, MODIS Aqua) sobre la ciudad, para comprobar a ojo qué hacía el cielo.
- **Detecciones de calor (NASA FIRMS):** capa opcional con detecciones térmicas VIIRS (NOAA-20) de los últimos 1–3 días UTC y su conteo a menos de 300 km de la ciudad. Una pequeña función serverless guarda la clave de FIRMS en el servidor y las respuestas se cachean 15 minutos.

## Hallazgos de la comparación modelo vs. satélite

Ventana de 14 días entre fines de noviembre y comienzos de diciembre de 2026, solo horas de luz. Ninguna de las dos series es una medición en tierra: es un contraste entre un modelo numérico y una estimación derivada de satélite.

| Ciudad | Sesgo | MAE / media | RMSE / media | r |
|---|---|---|---|---|
| Phoenix | −0,7 % | 10 % | 17 % | 0,946 |
| Los Vilos | +3,4 % | 20 % | 27 % | 0,917 |
| Toronto | +9,9 % | 35 % | 47 % | 0,837 |

MAE (W/m²) según el tipo de cielo, donde "cielo" es relativo al día más soleado del periodo y **no** es un índice de cielo despejado real:

| Ciudad | Despejado | Parcial | Nublado |
|---|---|---|---|
| Phoenix | 27 (12 días) | 133 (1 día) | 94 (1 día) |
| Los Vilos | 56 (4 días) | 99 (11 días) | – |
| Toronto | 38 (3 días) | 59 (7 días) | 66 (5 días) |

**Lectura con cautela**

- El acuerdo tiende a ser mejor con cielo despejado y peor en los demás casos, pero la muestra es pequeña y cubre una sola estación.
- El signo del error no es constante: según la ciudad y el día, el modelo queda por encima o por debajo de la estimación satelital. Un solo día nublado en Toronto explicó cerca del 60 % del exceso en una ventana de 8 días, así que el sesgo calculado con ventanas cortas es inestable.
- **Los totales diarios coinciden mucho mejor que los valores horarios.** Algunos días muestran una diferencia diaria de ±2 % con un MAE horario de 75–120 W/m², porque los errores horarios se compensan dentro del día. Cualquiera de las dos fuentes sirve para estimar energía diaria; la operación hora a hora (almacenamiento, despacho) es más sensible al error.

### Contraste de la tabla con las imágenes

Para cinco días con diferencias notables (o una referencia clara) comparé la tabla de error con las imágenes de color real de NASA GIBS. Cada imagen es una pasada de un satélite de órbita polar, es decir, una foto instantánea y no el día completo; los días son UTC en el mapa y locales en la tabla.

| Ciudad / día | Diferencia diaria (modelo vs. estimación satelital) | Qué muestra la imagen |
|---|---|---|
| Toronto, 26 nov | +70 % | Nubosidad espesa sobre la ciudad (Terra) |
| Toronto, 27 nov | −80 % | Nubosidad espesa sobre la ciudad (NOAA-20) |
| Toronto, 1 dic | +69 % | Ciudad en el borde de una banda de nubes (NOAA-20) |
| Phoenix, 26 nov | −1 % | Cielo despejado (Terra) |
| Phoenix, 4 dic | −27 % | Ciudad en el borde de una gran masa de nubes (NOAA-20) |

**Lectura:** los días con mayores diferencias son aquellos en que la ciudad estaba bajo nubes o en su borde, mientras que el día despejado coincide con mucha precisión. El signo no es consistente (el modelo queda por encima de la estimación satelital unos días y por debajo otros), lo que encaja mejor con errores de momento o de posición de las bandas de nubes, en cualquiera de las dos fuentes, que con un "el modelo no ve las nubes" en una sola dirección. El 27 de noviembre la imagen muestra nubosidad espesa mientras la estimación satelital es la más alta de las dos, así que la estimación satelital no es automáticamente la referencia. Son cinco casos y una foto por día: una observación, no un resultado.

## Fuentes de datos y atribución

| Datos | Fuente | Notas |
|---|---|---|
| Pronóstico, geocodificación | [Open-Meteo](https://open-meteo.com/) | API gratuita, uso no comercial, atribución CC BY 4.0 |
| Archivo histórico | Archivo de Open-Meteo (ERA5, Copernicus / ECMWF) | Viento a 100 m e irradiancia inclinada, hora a hora |
| Radiación satelital | API satelital de Open-Meteo (GOES-19 para América) | Solo para validación |
| Sismos | [Servicio de eventos FDSN de USGS](https://earthquake.usgs.gov/fdsnws/event/1/) | El catálogo M2,5+ es más completo en EE. UU.; usa M4,5+ para comparar regiones |
| Teselas del mapa | © colaboradores de OpenStreetMap | Uso ligero, según la política de uso de teselas |
| Detecciones de calor | [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) (VIIRS NOAA-20, casi en tiempo real) | Anomalías térmicas, no incendios confirmados; requiere una MAP_KEY gratuita en el servidor |
| Imágenes de satélite | [NASA GIBS](https://www.earthdata.nasa.gov/gibs) (teselas WMTS) | Mosaicos diarios de color real: VIIRS NOAA-20/21, MODIS Aqua y Terra hasta el 30 nov 2026 |

El plan gratuito de Open-Meteo es para uso no comercial. Cualquier uso comercial de este proyecto exigiría un plan de pago de Open-Meteo.

## Modelos y supuestos

- Factor de capacidad solar = irradiancia / 1000 × rendimiento (0,8), limitado a 0–1.
- Factor de capacidad eólico: curva de potencia genérica, cúbica entre la velocidad de arranque y la nominal.
- La inclinación por defecto es igual a la latitud absoluta; el azimut es 0 (sur) en el hemisferio norte y 180 (norte) en el sur.
- La batería mínima supone una carga constante igual a la producción media mensual. Es una cota inferior teórica, no una recomendación de dimensionamiento.
- No se modelan pérdidas por sombras, suciedad, temperatura, efecto estela ni restricciones de red.

## Tecnologías

React 19 · TypeScript · Vite · TanStack Query v5 · Recharts · react-leaflet / Leaflet · Vitest · ESLint · desplegado en Vercel.

## Ejecutar en local

```bash
git clone https://github.com/difepare/clima-energia.git
cd clima-energia
npm install
npm run dev        # http://localhost:5173
```

Para ver la capa de detecciones de calor en local, pide una clave gratuita en [FIRMS](https://firms.modaps.eosdis.nasa.gov/api/map_key/) y guárdala en un `.env.local` ignorado por git:

```
FIRMS_MAP_KEY=tu_clave
```

La clave no lleva el prefijo `VITE_` a propósito, para que nunca llegue al código del navegador. En desarrollo la lee un proxy de Vite; en producción la función de Vercel `api/fires.ts` lee la misma variable desde la configuración del proyecto.

```bash
npm run lint       # ESLint (incluye las reglas de react-hooks)
npm run test:run   # 65 pruebas unitarias
npm run build      # comprobación de tipos + build de producción
```

## Estructura del proyecto

```
api/
  fires.ts               Función de Vercel: proxy validado y cacheado de FIRMS (la clave queda en el servidor)
src/
  api.ts                 utilidad fetchJson (con AbortSignal)
  types.ts               tipos compartidos
  energy.ts              factores de capacidad solar y eólico (puras)
  stability.ts           métricas de estabilidad horaria (puras)
  quakes.ts              estilo por magnitud/profundidad, distancia, hace cuánto (puras)
  validation.ts          sesgo, MAE, RMSE, correlación (puras)
  daily.ts               error por día y clasificación del cielo (puras)
  gibs.ts                URLs de teselas de NASA GIBS y disponibilidad de capas (puras)
  firms.ts               parser del CSV de FIRMS, caja geográfica, filtro por radio (puras)
  use*.ts                hooks de datos (TanStack Query)
  App.tsx                diseño y estado
  EnergyPanel.tsx, HourlyCharts.tsx, ClimatologyPanel.tsx,
  ValidationPanel.tsx, CloudPanel.tsx, FireLayer.tsx, QuakePanel.tsx, CitySearch.tsx
```

## Decisiones de diseño

- **Funciones puras para todas las matemáticas**, separadas de React y cubiertas por pruebas unitarias. Las pruebas detectaron un caso límite real (una serie vacía producía `NaN`).
- **TanStack Query** para caché, cancelación y deduplicación. Los datos históricos usan `staleTime: Infinity`, porque el pasado no cambia.
- **Entradas con debounce** (deslizador de inclinación, buscador de ciudades) y `AbortController` para evitar peticiones inútiles.
- **Mapa cargado bajo demanda**, para que el paquete principal no pague por Leaflet.
- **Clave de API solo en el servidor.** La función acepta únicamente fuentes permitidas, de 1 a 3 días y un área acotada, así que no puede usarse como proxy abierto contra la cuota de la clave, y nunca reenvía el texto de error del servicio externo.
- **Etiquetado honesto**: cada comparación dice lo que no es (una medición en tierra, un índice real de cielo despejado) y lo que la muestra puede y no puede sostener.

## Limitaciones

- Los factores de capacidad usan curvas genéricas; un proyecto real necesita datos del equipo y pérdidas del sitio.
- La comparación modelo vs. satélite cubre 14 días, tres ciudades y una sola estación.
- El catálogo de USGS no es igual de completo entre países para magnitudes bajas.
- El plan gratuito de Open-Meteo es no comercial y tiene límite de peticiones.
- Las imágenes de satélite son una pasada polar por día. Terra dejó de recoger nuevos datos científicos el 1 de diciembre de 2026 y la entrega de datos de Suomi NPP terminó a comienzos de noviembre, por lo que esas capas están limitadas por fecha en la aplicación; se espera retirar Aqua pronto, y por eso NOAA-20/21 van primero.
- Los conteos de FIRMS son detecciones, no incendios únicos: un mismo fuego visto en dos pasadas cuenta dos veces. Las detecciones térmicas también incluyen quemas agrícolas y fuentes industriales de calor (una comprobación en diciembre cerca de Toronto devolvió un puñado de detecciones de baja potencia que probablemente son industriales y no incendios forestales). La capa es independiente del día de imagen elegido arriba.

## Próximos pasos posibles

- Banda de incertidumbre en la estimación de energía, derivada del error observado entre modelo y satélite.
- Ventanas de comparación más largas y un índice de cielo despejado propiamente dicho.
- Alertas operativas sobre el pronóstico horario: caídas bruscas de producción, rachas largas de baja producción, viento por encima del corte del aerogenerador.

## Licencia

MIT. Consulta [LICENSE](LICENSE). Los datos siguen bajo las licencias de sus proveedores (ver arriba).