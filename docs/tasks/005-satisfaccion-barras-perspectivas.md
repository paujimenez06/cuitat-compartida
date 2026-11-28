# Tarea 005 — Satisfacción, barras, indicadores y perspectivas

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-005` (worktree ya creado, rama `task/005-satisfaccion` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/engine/` **excepto `grid.ts`** (puedes ampliar `index.ts` y los archivos de la tarea 003).
- `frontend/src/ui/` (componentes nuevos).
- `frontend/ui-preview.html` y `frontend/src/ui/preview.ts` (página de prueba visual, nueva).

**No toques:** `core/`, `config/`, `render/`, `dev/`, `main.ts`, backend. (La tarea 002 está trabajando en paralelo en `config/`, `render/`, `dev/` y `main.ts`.)

## Objetivo
El corazón del reto (requisito 4): **calcular cómo vive cada colectivo y cada protagonista la ciudad** y **mostrarlo con barras**. GDD: secciones 9 (indicadores y barras), 10.3 (fórmula) y 10.4 (felicidad).

Como `map.json` aún no existe, los tests usan un **mapa sintético** (como en la tarea 003).

---

## A. Población por colectivo (`engine/population.ts`)
Todavía no hay habitantes individuales. Reparto provisional (constantes en `engine/`, anótalas en el informe para pasarlas a config):
- Residentes de cada edificio `residential` repartidos por colectivo: joves 12 %, gent_gran 18 %, families 25 %, dones_nit 10 %, mobilitat_reduida 6 %, nouvinguts 11 %, estudiants 12 %, comerciants 6 %.
- Además, cada edificio `commercial` aporta `jobs × occupancy` personas al colectivo `comerciants` (su "casa" a efectos de cálculo es la tienda).
- Resultado: para cada colectivo, lista de `{ cell, people }`.

## B. Satisfacción (`engine/satisfaction.ts`)
Fórmula del GDD 10.3, con estas concreciones:
- **Necesidades a partir de capas** (0–100), muestreando con `sampleLayers` de `layers.ts`:
  - `quiet = 100 − noise` (de noche y madrugada, el ruido cuenta ×1.5 antes de restar).
  - `safety`: de noche/madrugada `0.7 × light + 0.3 × min(activity, 60) / 0.6`; de día/tarde 70 fijo.
  - `activity = activity`, `cleanliness = cleanliness`, `accessibility = accessibility`.
  - `mobility = 100 − 0.5 × traffic` (provisional hasta el tráfico real de la tarea 10).
- **Dónde se mira:** casa (peso 0.6, media en radio 2 de la casa) y "recorridos" (peso 0.4). Mientras no haya rutas, recorridos = media del distrito de la casa (o radio 6 si no hay distritos). Usa los pesos de `balance.happiness.homeWeight` y `routeWeight`.
- **Franja:** cada colectivo y protagonista se evalúa en la franja actual, **excepto `dones_nit`**, que siempre usa los valores de noche.
- `satisfaccion_base = Σ (peso_n × valor_n) / Σ peso_n` con los pesos de `colectivos.json` (colectivos) o `needs` (protagonistas).
- **Protagonistas:** `+ aiModifier` + suma de `memory[].modifier`, **todo recortado a ±15** (`balance.ai`), luego `clamp(0, 100)`.
- **Suavizado:** el valor mostrado se mueve hacia el objetivo con `balance.happiness.smoothingGameSeconds` (~3 s) para que las barras se animen. Funciones separadas: `computeTargets(...)` (puro) y `smooth(current, target, dt)`.
- Actualiza `Building.satisfaction` de cada edificio residencial (media de sus colectivos).

## C. Felicidad e indicadores (`engine/happiness.ts`)
- `HappinessSnapshot`: `byGroup` (media ponderada por personas), `byProtagonist`, `general` = media de todos los colectivos ponderada por personas, con cada protagonista contando como **3 personas** (`balance.happiness.protagonistWeight`).
- `CityIndicators` (0–100, GDD 9.2), fórmulas:
  - `coexistence` = general − 5 × conflictos activos − 10 × protestas activas.
  - `perceivedSafety` = media de `safety` **de noche** en las casas de todos.
  - `noise` = media de `noise` en las casas (más alto = peor).
  - `cleanliness` = media de `cleanliness` en las casas.
  - `mobility` = media de `mobility`.
  - `inclusion` = satisfacción del colectivo más bajo.
  - `publicSpaceUse` = media de `activity` en casillas `park` y calles `vianants` (si no hay, media de `activity` en calles).
  - `activity` = media de `activity` en calles.
  - `cost` = `100 × min(1, mantenimiento / max(ingresos, 0.01))` (más alto = peor), con `getEconomy` de la tarea 003.
- `happinessHistory`: una entrada por día de juego (al cambiar de día).
- Conecta todo en la fachada `Engine` (`index.ts`): recálculo al construir, retirar, activar/desactivar política y cambiar de franja; suavizado en cada `advance`; emite `happinessUpdated`. Sustituye la felicidad provisional de la tarea 003, de modo que la economía use la felicidad real.

## D. Previsión ▲▼ (`engine/forecast.ts`)
- `forecastBuild(map, state, action)` donde `action` es colocar o retirar un elemento, trazar calle o activar una política. Devuelve el **cambio esperado** por colectivo y por protagonista (objetivo después − objetivo antes, sin suavizado), sin modificar el estado.
- Lo usará la UI antes de confirmar una construcción. Debe tardar < 30 ms en el mapa de 64 × 48.

## E. Perspectivas (`engine/perspective.ts`)
- `perspectiveHeatmap(map, state, perspective, period)` → `Heatmap` (contrato) donde cada casilla vale **la satisfacción que tendría ese colectivo o protagonista si viviera ahí** (misma fórmula, usando la casilla como casa).
- Es lo que pintará "Veure la ciutat com…" (GDD 9.6). < 50 ms en 64 × 48.

## F. Componentes de UI (`frontend/src/ui/`)
HTML/CSS normal, **sin frameworks**, textos en **catalán**, pensados para móvil en horizontal (GDD 15 y 15.1). Cada componente: `mount(container)`, `update(datos)`, `destroy()`. **No los conectes a `main.ts`** (lo hará el integrador).
- `HappinessBar`: barra de felicidad general (color de rojo a verde) con número; al tocarla despliega el **desglose por colectivo**: una barra por colectivo con nombre en catalán, valor y **flecha ▲▼** según la tendencia (comparando con el valor de hace ~10 s de juego). Animación suave al cambiar.
- `IndicatorsPanel`: las 9 barras de indicadores con su nombre en catalán ("Convivència", "Seguretat percebuda", "Soroll", "Neteja", "Mobilitat", "Inclusió", "Ús de l'espai públic", "Activitat", "Cost"). En "Soroll" y "Cost", más alto se pinta peor.
- `ForecastBadge`: lista compacta de ▲▼ por colectivo y protagonista a partir de `forecastBuild` (solo los cambios de más de 1 punto, ordenados por magnitud), para mostrar junto al cursor de construcción.
- `ProtagonistCard`: ficha (GDD 9.5) con nombre, edad, barra de satisfacción, barras por necesidad, últimos 3 recuerdos y el origen de los modificadores ("+5 per l'assemblea").
- **Página de prueba** `frontend/ui-preview.html` + `src/ui/preview.ts`: monta los 4 componentes con datos de ejemplo que cambian cada 2 s. Se abre en `npm run dev` → `/ui-preview.html`.

---

## Fuera de esta tarea
Rutas reales y tráfico (tarea 10), zonas y crecimiento (tarea 4), HUD completo y menús (tarea 6), conectar con `main.ts` y la vista 3D (integrador), IA.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests de: necesidades desde capas (incluido ruido ×1.5 de noche y seguridad de día fija), `dones_nit` usa siempre la noche, recorte ±15 de los protagonistas, peso ×3 de los protagonistas en la felicidad general, las 9 fórmulas de indicadores, que la economía usa la felicidad real, `forecastBuild` no modifica el estado y **da signos opuestos para colectivos distintos** en un caso como "terraza junto a viviendas" (joves ▲, gent_gran ▼), y la perspectiva devuelve un mapa del tamaño correcto.
- [ ] Tiempos medidos de `forecastBuild` y `perspectiveHeatmap` anotados en el informe.
- [ ] `/ui-preview.html` muestra los 4 componentes y se ven bien a 844 × 390.
- [ ] `engine/` sigue sin Three.js ni DOM; los componentes de `ui/` no importan Three.js.
- [ ] README de `engine/` y `ui/` actualizados.

---

## Informe de Codex
*(Rellenar al terminar: archivos, comandos, tiempos, decisiones, dudas. Si puedes, una captura de `/ui-preview.html` en `docs/tasks/img/005-preview.png`.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
