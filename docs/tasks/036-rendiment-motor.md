# Tarea 036 — Rendimiento del motor: no recalcular capas y satisfacción en cada frame

**Estado:** Integrada (hecha por Claude)
**Ola:** en paralelo con la 022 (Codex) y la 030 (Claude).
**Carpeta de trabajo:** `~/hackeps/cuitat-036` · **Rama:** `task/036-rendiment-motor`
**Carpetas permitidas:** `frontend/src/engine/` (sobre todo `index.ts` → `advance()` y `refreshHappiness()`, `layers.ts`, `satisfaction.ts`, el cálculo de indicadores) y sus tests; `docs/RENDIMENT.md` (añadir la fila "después").
**No toques:** en `engine/index.ts`, las líneas de pausa por conflicto/asamblea (`bus.on('conflictOpened'…)`, `bus.on('assemblyOpened'…)`): las cambia la **030** a la vez. Nada de `ui/`, `render/`, `app.ts`, `sim/`.

## Objetivo
Que la lógica del juego quepa en el presupuesto de `docs/RENDIMENT.md`: **≤ 4 ms por frame**. Hoy son 3,7–4,2 ms en un portátil M5 y **~6,8 ms con CPU ×4** (móvil emulado).
Base: la medición de la tarea 033. El perfil muestra que casi todo el tiempo está en `engine.advance` → `computeIndicators` → `createLayerSampler` / `sampleLayers` / `createSatisfactionEvaluator`, que se ejecutan **en cada frame** aunque la ciudad no cambie.

## Qué hacer
1. **Capas con caché y "sucio":** `computeLayers` solo se recalcula si cambió algo que las afecta (calles, edificios, elementos, zonas, políticas, franja del día, tráfico) o, como mucho, **1 vez por segundo de juego**. Un contador de versión en el estado o en `Engine` (por ejemplo `layersVersion++` en cada cambio) basta. `Engine.computeLayers()` devuelve la caché si la versión y la franja no han cambiado (si piden otra franja u otras opciones, se calcula aparte, sin caché).
2. **Indicadores y felicidad:** `computeIndicators` y el `structuredClone` de `happinessUpdated` como mucho **2 veces por segundo real** o cuando haya un cambio (decisión del jugador, `refreshHappiness`). La felicidad tiene que seguir acercándose a su objetivo de forma suave (la interpolación por frame es barata; lo caro son los objetivos).
3. **`refreshHappiness` agrupado:** varias llamadas en el mismo frame (por ejemplo, varios `buildingsChanged` seguidos) se convierten en un solo recálculo al final del frame. `refreshHappiness(true)` (inmediato) sigue siendo inmediato.
4. **Medir antes y después** con lo de la 033: `?fixture=city&n=400&fps` y `src/dev/measure.mjs` (PC alta y CPU ×4), y añadir las filas "después" a `docs/RENDIMENT.md`.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan; **ningún test existente cambia de resultado** (los números del juego son los mismos, solo se calculan menos veces).
- [ ] Test: 60 `advance(1/60)` seguidos sin cambios en la ciudad llaman a `computeLayers` como mucho 1 vez (espía o contador).
- [ ] Test: tras construir un elemento, la siguiente lectura de capas ya lo incluye (la caché se invalida).
- [ ] Test: 5 `buildingsChanged` en el mismo frame provocan 1 solo `computeTargets`.
- [ ] `docs/RENDIMENT.md` con la lógica por frame antes/después (objetivo ≤ 4 ms con CPU ×4).

---

## Informe (hecha por Claude; Codex no llegó a empezarla)

### Qué se ha hecho
- **`engine/happiness.ts`:** `computeIndicators` se parte en `computeLayerIndicators` (lo caro: dos evaluadores de satisfacción, la franja actual y la noche, que calculan las capas) y `combineIndicators` (lo barato: convivencia, inclusión y coste, que dependen de la felicidad y el dinero). `computeIndicators` sigue existiendo y da exactamente lo mismo.
- **`engine/index.ts`:**
  - `version`: sube en `refreshHappiness` y con `buildingsChanged`/`reactionsReceived`; cualquier cambio que mueva capas, población o satisfacción la sube.
  - Los indicadores de capas se reutilizan mientras no cambien la versión ni la franja; red de seguridad: como mucho cada `INDICATOR_REFRESH_GAME_SECONDS` = 5 s de juego. La parte barata se recalcula en cada frame.
  - `buildingsChanged` y `reactionsReceived` ya no recalculan al momento: marcan pendiente y `advance()` hace **un solo** `assignWealth` + `refreshHappiness` al empezar el siguiente frame, aunque lleguen muchos (el crecimiento emite varios seguidos).
  - `engine.stats` (`targetPasses`, `layerIndicatorPasses`) para tests y medición.
- No se toca la pausa por conflicto (030) ni `Engine.computeLayers()` (lo usan `ai/`, `civic/` y `app/walk` en momentos puntuales; cachearlo no hacía falta para el presupuesto y abría riesgo de capas viejas).

### Pruebas
- `npm run build` y `npm test`: **368 tests**; **ningún test existente cambia** (los números del juego son los mismos). 4 nuevos en `engine/performance.test.ts`: 60 frames sin cambios → ≤ 1 cálculo de capas; tras construir, los indicadores ya lo incluyen (iguales a `computeIndicators` sin caché); 5 `buildingsChanged` en un frame → 1 recálculo; con el tiempo corriendo, los indicadores en caché son iguales a los recalculados y se refrescan a los 5 s de juego.
- Medición antes/después en `docs/RENDIMENT.md`: lógica **4,23 → 0,43 ms** (portátil) y **10,37 → 1,53 ms** (CPU ×4). Presupuesto ≤ 4 ms cumplido.
- Pendiente: móvil real; picos puntuales de `sim` (crecimiento y tráfico).

## Revisión del supervisor
Hecha e integrada por el supervisor.
