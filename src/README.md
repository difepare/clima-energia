# Clima y energía · América

![test](https://github.com/difepare/clima-energia/actions/workflows/ci.yml/badge.svg)

Panel web para explorar el **clima de cualquier ciudad de América** con una pregunta de fondo: *¿qué mezcla de energía solar y eólica da la producción más estable?*

Combina pronóstico en vivo, histórico de 3 años y métricas de estabilidad hora a hora.

**Demo:** <https://TU-PROYECTO.vercel.app> *(reemplaza con tu URL)*

![Captura del panel](docs/captura.png) *(añade una captura en la carpeta `docs/`)*

## Qué hace

- **Clima actual y pronóstico** de cualquier ciudad (temperatura, humedad, viento, radiación solar).
- **Buscador de ciudades** con geocodificación y filtro "Solo América", más accesos rápidos a ocho ciudades. Recuerda la última ciudad elegida.
- **Series horarias** de radiación (global y directa normal) y de viento a 10 m y 120 m.
- **Energía estimada por kW instalado** para solar y eólica, con una mezcla ajustable.
- **Panel solar inclinado:** inclinación ajustable, con orientación al sur en el hemisferio norte y al norte en el sur.
- **Estacionalidad:** rendimiento medio mensual con 3 años de histórico (ERA5) y búsqueda de la mezcla con menor variación entre meses.
- **Estabilidad hora a hora:** horas críticas, racha máxima sin producción, variabilidad horaria y batería mínima teórica.

## Datos

Todos los datos vienen de [Open-Meteo](https://open-meteo.com/), sin clave de API:

| Uso | API | Variables |
|---|---|---|
| Clima actual y pronóstico | Forecast API | temperatura, humedad, viento a 10 y 120 m, radiación global, directa normal e inclinada (GTI) |
| Buscador de ciudades | Geocoding API | nombre, coordenadas, país, zona horaria |
| Histórico de 3 años | Historical Weather API (ERA5, ~25 km) | radiación inclinada y viento a 100 m |

## Modelos y supuestos

Son estimaciones **simplificadas, con fines educativos**:

- **Solar:** factor de capacidad = radiación inclinada / 1000 W/m² × rendimiento global de 0.8. No modela temperatura, sombras ni degradación.
- **Eólica:** curva de potencia genérica con arranque a 3 m/s, potencia nominal a 12 m/s y corte a 25 m/s, con potencia proporcional al cubo de la velocidad entre arranque y nominal.
- **Alturas distintas:** el pronóstico usa viento a 120 m y el histórico a 100 m (no hay 120 m en el histórico), así que sus cifras no son comparables al detalle.
- **Batería:** mínimo teórico, sin pérdidas, para sostener una carga constante igual a la media de cada mes. No incluye la estacionalidad entre meses.

## Resultados de ejemplo

ERA5, años 2023 a 2025, inclinación inicial igual a la latitud. Producción anual por kW instalado:

| Lugar | Solar (kWh/kW) | Eólica (kWh/kW) | Mejor mezcla por estabilidad mensual |
|---|---|---|---|
| Toronto | 1273 | 1665 | 60 % solar / 40 % eólica (variación mensual 13 %) |
| Santiago de Chile | 1706 | 99 | 100 % solar |
| Los Vilos, Chile | 1690 | 373 | 75 % solar / 25 % eólica (sin mejora frente a solar sola) |

Estabilidad hora a hora (menos es mejor, salvo indicación):

| Lugar y escenario | Horas < 10 % | Racha máx. | CV horario | Batería (kWh/kW) |
|---|---|---|---|---|
| Toronto, solar sola | 65 % | 93 h | 151 % | 24.7 |
| Toronto, eólica sola | 50 % | 189 h | 125 % | 78.7 |
| Toronto, mezcla 65/35 | 49 % | 66 h | 99 % | 30.2 |
| Los Vilos, solar sola | 60 % | 65 h | 137 % | 24.4 |
| Los Vilos, eólica sola | 87 % | 413 h | 236 % | 37.8 |
| Los Vilos, mezcla 75/25 | 61 % | 47 h | 133 % | 20.7 |

## Lo que aprendí construyéndolo

- **La complementariedad depende del sitio y de la escala de tiempo.** En Toronto el viento y el sol tienen ciclos estacionales opuestos y la mezcla estabiliza mucho. En Los Vilos suben y bajan juntos, y la mezcla no mejora la variación mensual.
- **Normalizar importa.** La batería "por kW instalado" parece mejorar al mezclar con una fuente débil, pero solo porque hay menos energía que sostener. Medida como autonomía en horas de carga media, esa mejora desaparece (Los Vilos: 126 h solar sola frente a 133 h mezcla).
- **Una ciudad no es un sitio eólico.** El punto de una ciudad puede estar en un valle, y un reanálisis de ~25 km no resuelve la brisa local ni la topografía.

## Limitaciones

- Los reanálisis suavizan los extremos locales, y los resultados eólicos probablemente subestiman el recurso real. Para un proyecto real harían falta mediciones en sitio.
- Los resultados dependen de la ventana de 3 años y de los parámetros del modelo.
- No sustituye un estudio de ingeniería.

## Stack

React 19 · TypeScript · Vite · TanStack Query · Recharts · Vitest

## Cómo ejecutarlo

```bash
git clone https://github.com/TU-USUARIO/clima-energia.git
cd clima-energia
npm install
npm run dev
```

Otros comandos: `npm run build`, `npm run lint`, `npm test` (modo vigilancia), `npm run test:run` (una sola ejecución).

## Estructura

```
src/
├── energy.ts            # modelos solar y eólico (funciones puras)
├── stability.ts         # métricas de estabilidad horaria (funciones puras)
├── api.ts               # utilidad de peticiones
├── use*.ts              # hooks de datos (TanStack Query)
├── CitySearch.tsx       # buscador de ciudades
├── HourlyCharts.tsx     # gráficos de radiación y viento
├── EnergyPanel.tsx      # energía estimada del pronóstico
└── ClimatologyPanel.tsx # estacionalidad y estabilidad con histórico
```

## Decisiones de diseño

- La lógica de cálculo vive en funciones puras, separada de los componentes, y por eso se prueba con Vitest sin red ni React.
- Las peticiones se cancelan con `AbortController` o con la señal de TanStack Query al cambiar de ciudad.
- Al mover la inclinación se conservan los datos anteriores mientras llegan los nuevos, pero **solo si la ciudad es la misma**, para no mostrar datos de otro lugar.
- El análisis histórico, que descarga miles de datos horarios, se lanza con un botón y se guarda en caché.

## Próximos pasos

- Mapa de sismos de América con el feed del USGS.
- Comparar el modelo con radiación derivada de satélite.
- Pruebas de componentes con Testing Library.

## Licencias y atribución

Datos meteorológicos de [Open-Meteo.com](https://open-meteo.com/) bajo licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), con reanálisis ERA5 (Copernicus / ECMWF). La API gratuita es solo para uso no comercial.

Licencia del código: *elige una (por ejemplo MIT) y añade el archivo `LICENSE`.*