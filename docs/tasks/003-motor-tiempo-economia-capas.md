# Tarea 003 — Motor: estado, tiempo, economía y capas

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-003` (worktree ya creado, rama `task/003-motor` ya activa: **no cambies de rama**).
**Carpetas permitidas:** `frontend/src/engine/` **excepto `grid.ts`** (lo hace la tarea 002 en paralelo).
**No toques:** `core/`, `config/`, `render/`, `main.ts`, backend.

## Objetivo
El **motor puro** del juego (sin Three.js, sin DOM): estado de la partida, reloj con velocidades, economía y las capas espaciales. Todo testeable con Vitest. GDD: secciones 5, 7, 7.1, 8, 13 y 14.

Se trabaja **en paralelo** con la tarea 002 (mapa y vista) y la 007 (IA). Como `map.json` aún no existe, los tests usan un **mapa sintético pequeño** creado en el propio test (p. ej. 12 × 8).

## A. Estado (`engine/state.ts`)
- `createGame(map: MapData, config): GameState` a partir de `MapData` y de la config de `src/config/index.ts` (dinero inicial, calles, edificios e `initialItems` del mapa, protagonistas desbloqueados en "poble", semilla).
- El estado es un objeto plano serializable (cumple `GameState`).

## B. Tiempo (`engine/time.ts`)
- `advance(state, realSeconds)`: avanza según `speed` (0, 1, 2, 4); 1 día = `balance.time.daySeconds` a ×1; franjas mati/tarda/nit/matinada de igual duración; `dayOfWeek`.
- `setSpeed`, `skipToPeriod(state, period)` (salta al inicio de la siguiente franja indicada).
- **Pausa automática**: `pause(reason)` / `resume(reason)` con varias razones a la vez (conflicto, asamblea…): solo se reanuda cuando no queda ninguna.
- Devuelve los cambios de franja ocurridos para poder emitir `periodChanged`.

## C. Economía (`engine/economy.ts`)
- GDD 13: `ingresos/s = (impuestos_residentes + impuestos_comercio + ingresos_servicios) × (0.5 + felicidad_general/100) − Σ mantenimiento`.
- Mantenimiento de calles (por casilla), elementos, líneas de bus (aún no hay) y **políticas activas** (coste por minuto de juego).
- `incomeDuringEventsOnly` del escenario: no cuenta fuera de eventos.
- Desglose para la UI: `{ income, maintenance, net }` por segundo.
- Acciones con coste: `buyRoad`, `buyItem`, `removeItem` (devuelve el 50 %), `activatePolicy`, `deactivatePolicy`. Fallan sin cambiar nada si no hay dinero. **No validan adyacencia ni casillas** (eso es `grid.ts`, lo conectará el integrador): solo dinero y que el id exista.
- Cada acción añade un `DecisionRecord` al estado (para el balance del mandato).

## D. Capas (`engine/layers.ts`)
- `computeLayers(map, state, period): LayerGrid` con las 6 capas (`noise`, `light`, `activity`, `cleanliness`, `accessibility`, `traffic`) como `Float32Array` de `width × height`, valores 0–100.
- Fuentes: efectos de los elementos del catálogo (radio y atenuación lineal, solo en sus `periods`), calles (ruido y tráfico según tipo: `vianants` sin ruido de tráfico, `avinguda` el doble), edificios comerciales (actividad, ruido de tarde/noche), efectos de **políticas activas** y `LayerEffect` de resoluciones guardadas.
- Valor base por capa configurable (`balance.json` puede no tenerlo: usa constantes en `engine/` y anótalo en el informe para que el integrador lo pase a config).
- Función de muestreo `sampleLayers(grid, cells)` → media por capa (la usará la satisfacción).
- Rendimiento: recalcular todo el mapa 64 × 48 con ~300 fuentes en < 10 ms.

## E. Guardado (`engine/save.ts`)
- `serialize(state)` / `deserialize(json)` con comprobación de `version`.
- `saveGame(storage, state)` / `loadGame(storage)` recibiendo un objeto tipo `Storage` (inyectado; en tests, uno falso). Sin `window` dentro del motor.

## F. Fachada (`engine/index.ts`)
Una clase o conjunto de funciones `Engine` que guarda el estado, expone las acciones anteriores y emite eventos del `EventBus` de `core/events.ts` (`timeTick`, `periodChanged`, `speedChanged`, `constructionCompleted`, `constructionRemoved`, `roadDrawn`, `policyActivated`, `policyDeactivated`, `gameSaved`, `gameLoaded`).

## Fuera de esta tarea
Satisfacción y felicidad (tarea 5), zonas y crecimiento (tarea 4), tráfico real (tarea 10), validación de casillas (`grid.ts`, tarea 2), IA.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests de: velocidades y pausa (incluida pausa con varias razones), salto a la noche, cambio de franja y de día de la semana, fórmula de ingresos (felicidad 0 → ×0.5, 100 → ×1.5), mantenimiento de políticas, compra sin dinero, devolución del 50 %, capas (atenuación, franjas, `vianants` sin tráfico), guardado y carga.
- [ ] Prueba de rendimiento de `computeLayers` documentada en el informe.
- [ ] `engine/` no importa Three.js ni usa `window` o `document`.
- [ ] `engine/README.md` explica cada archivo y cómo probarlo.

---

## Informe de Codex
*(Rellenar al terminar.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
