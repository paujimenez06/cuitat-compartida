# Tarea 003 — Motor: estado, tiempo, economía y capas

**Estado:** En revisión (Claude)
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
- [x] `npm run build` y `npm test` pasan.
- [x] Tests de: velocidades y pausa (incluida pausa con varias razones), salto a la noche, cambio de franja y de día de la semana, fórmula de ingresos (felicidad 0 → ×0.5, 100 → ×1.5), mantenimiento de políticas, compra sin dinero, devolución del 50 %, capas (atenuación, franjas, `vianants` sin tráfico), guardado y carga.
- [x] Prueba de rendimiento de `computeLayers` documentada en el informe.
- [x] `engine/` no importa Three.js ni usa `window` o `document`.
- [x] `engine/README.md` explica cada archivo y cómo probarlo.

---

## Informe de Codex
### Resultado
Implementado el motor puro en la rama existente `task/003-motor`, sin cambiar de rama.
El reloj respeta velocidades, pausas simultáneas y cambios de franja/día; la fachada integra dinero por franja.
Las compras, retiradas y políticas generan decisiones y eventos; el guardado recibe almacenamiento inyectado.
Las seis capas se calculan por casilla, con catálogo, políticas, resoluciones y muestreo para satisfacción.

### Archivos
- Creados en `frontend/src/engine/`: `state.ts`, `time.ts`, `economy.ts`, `layers.ts`, `save.ts`, `index.ts` y `engine.test.ts`.
- Actualizado `frontend/src/engine/README.md`: API, integración, convenciones y pruebas.
- Actualizado este archivo: criterios e informe. No se modificaron `grid.ts`, contratos, configuración, render, entrada ni backend.

### Verificación de aceptación
- `npm run build` en `frontend/`: correcto (TypeScript y Vite). Vite conserva el aviso del bundle del esqueleto de más de 500 kB; no hay errores de compilación.
- `npm test -- --reporter=verbose`: **41 pruebas correctas**, en 3 archivos; 35 pruebas nuevas del motor y 6 existentes.
- Pruebas nuevas: estado inicial y copias independientes; velocidades 0/1/2/4; varias razones de pausa y restauración; salto a la siguiente noche; todas las franjas y semanas; reloj configurable y precisión de fotogramas; fórmula de ingresos a felicidad 0 y 100; mantenimiento de calles, elementos, políticas y líneas de bus simuladas; ingresos de escenario solo durante eventos; compras fallidas atómicas; devolución del 50 %; decisiones; atenuación y periodos de capas, comercio, políticas por ámbito/calendario, resoluciones y límites; calles de peatones sin tráfico; guardado/carga/errores; eventos y pausa en una frontera de franja.
- `PYTHONDONTWRITEBYTECODE=1 /Users/paujimenezmoreno/hackeps/cuitat-compartida/backend/.venv/bin/python -m pytest -p no:cacheprovider` desde `backend/`: **27 pruebas correctas**. Se reutilizó el entorno existente, sin modificar backend.
- `git diff --check`: correcto. Búsqueda de `window`, `document` e imports de Three.js en los `.ts` del motor: sin coincidencias.
- No se añadieron dependencias. Para verificar se reutilizó temporalmente `node_modules` del worktree principal; el enlace se retiró antes de terminar.

### Rendimiento
Prueba reproducible incluida en `engine.test.ts`: mapa sintético **64 × 48**, **300 fuentes** (150 escenarios de eventos y 150 farolas) de noche, 20 recálculos de calentamiento y 100 medidos con `performance.now()`.
Resultado en este Mac, Node **26.8.1**: **media 0,233 ms**, **p95 0,325 ms**, **máximo 0,576 ms** por recálculo. La prueba exige media y p95 < 10 ms.
Comando: `npm test -- src/engine/engine.test.ts --reporter=verbose` desde `frontend/`.

### Decisiones y puntos para el integrador
- El estado sigue exactamente `GameState`: los motivos temporales de pausa viven en un `WeakMap`, sin clases ni campos añadidos al guardado. Guardar en pausa conserva velocidad 0; tras cargar, la UI puede elegir la velocidad cuando cierre su modal.
- Saltar a una franja es inmediato, devuelve todos los cambios cruzados, mantiene la velocidad e integra la economía. Funciona en pausa manual; una pausa automática bloquea el salto. Si un evento abre un conflicto en mitad del avance, se detiene en esa frontera y no acredita el tiempo restante.
- Activar una política exige saldo para un minuto, sin cobrar una cuota inicial inexistente en el contrato. El mantenimiento se descuenta al avanzar; costes, ingresos y efectos respetan días/franjas. Los ingresos de multas entran en el bruto sujeto al multiplicador de felicidad.
- Las políticas se aplican uniformemente una sola vez al ámbito de ciudad/casillas; su radio no multiplica emisiones ni desborda el ámbito. Los elementos y efectos de resoluciones sí tienen atenuación radial euclídea. Los comercios escalan sus emisiones con la ocupación. Se limita a 0–100 después de sumar todas las fuentes.
- **Pendiente de pasar a configuración por el integrador:** bases de ruido/luz/actividad/tráfico = 0, limpieza/accesibilidad = 50 (`BASE_LAYERS`, con sobreescritura opcional); tráfico provisional por calle Carrer/Avinguda/Vianants = 10/20/0. Ruido de calle tomado del catálogo, sin duplicarlo: 5/10/−8. Son aproximaciones hasta el tráfico real de la tarea 010.
- No hay líneas de bus ni calendario de eventos en `GameState`: `EconomyOptions` permite inyectar `busLineCount` y `eventActive` como datos provisionales, sin cambiar contratos. Por defecto no hay líneas/evento; el mantenimiento del escenario siempre se cobra. El integrador deberá partir el avance si cambia el evento dentro de un mismo intervalo.
- La felicidad e indicadores iniciales son valores provisionales; sus cálculos completos corresponden a la tarea 005. No se implementó crecimiento, tráfico real, IA ni validación de casillas.
- Validación del guardado: versión, colecciones principales, coherencia temporal y resúmenes numéricos; no sustituye un validador completo para importar archivos de terceros.
- Sin bloqueos pendientes de esta tarea. La conexión con `main.ts`, mapa real y UI corresponde al integrador, como indica el alcance.

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`** (con un arreglo del supervisor).

Comprobado: `npm run build` correcto, **42 tests** correctos, sin Three.js/`window`/`document` en `engine/`. Código claro; buen diseño de la pausa con varias razones fuera del estado guardado y del clamp único al final de las capas. Rendimiento de capas excelente (~0,2 ms).

**Arreglo del supervisor:** `buyRoad` duplicaba calles y cobraba de nuevo al trazar sobre calles existentes (lo normal al arrastrar). Ahora solo cobra y añade casillas nuevas. Test añadido: `never duplicates roads and charges only new cells`.

**Pendiente para el integrador / próximas tareas:**
1. Pasar `BASE_LAYERS` y `ROAD_TRAFFIC` a `balance.json` (con campo en `BalanceConfig`).
2. Precio de puente: `buyRoad` no sabe qué casillas son agua; al conectar con `grid.ts` (tarea 002) el integrador cobrará el ítem `bridge` en las casillas `water`.
3. `happiness.general` es provisional hasta la tarea 005.
