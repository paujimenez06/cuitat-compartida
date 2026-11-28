# Tarea 004 — Zonas, demanda y crecimiento

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-004` (worktree ya creado, rama `task/004-zonas` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/sim/` (todo).
- `frontend/src/dev/harness.ts` y `frontend/src/dev/README.md` (para probar las zonas en el banco de pruebas).
- `frontend/src/ui/DemandBars.ts` (componente nuevo; **no edites** `ui/README.md` ni otros archivos de `ui/`).

**No toques:** `engine/` (la tarea 005 lo está cambiando en paralelo), `core/`, `config/`, `render/`, `main.ts`, backend.

## Objetivo
Que la ciudad **crezca sola** como en Skylines: el jugador pinta zonas junto a las calles y los edificios aparecen poco a poco según la **demanda R/C/T**. GDD: sección 4.4 (zonas), 10.4 (edificios que se vacían) y 13 (economía).

---

## A. Pintar zonas (`sim/zones.ts`)
- `paintZones(state, map, cells, zoneType, config)`: marca casillas como zona `residential`, `commercial` o `work`.
- Solo casillas `grass` del mapa, sin calle, sin elemento ni edificio, y a **distancia ≤ 2 (Manhattan) de una calle** (usa `grid.ts`). Las demás se ignoran.
- Coste: el `cost` del ítem de zona del catálogo **por casilla nueva**; si no hay dinero para todas, no pinta ninguna. Volver a pintar una casilla con otra zona la cambia (sin coste) si no tiene edificio.
- `unpaintZones(state, cells)`: quita la zona de casillas sin edificio (sin devolución).
- Cada acción añade un `DecisionRecord` a `state.decisions` (kind `paintZone` / `unpaintZone`, resumen en catalán).
- Devuelve las zonas añadidas o cambiadas.

## B. Demanda R/C/T (`sim/demand.ts`)
`computeDemand(state)` → `{ residential, commercial, work }` en 0–100 (50 = equilibrio). Fórmulas iniciales (constantes en `sim/constants.ts`; anótalas en el informe para pasarlas a config):
- `residents = Σ residents`, `workers = 0.5 × residents`, `jobs = Σ jobs × occupancy` de comercial y trabajo.
- **Residencial** = `clamp(50 + 50 × (jobs − workers) / max(workers, 1) + 0.5 × (felicidad_general − 50))`.
- **Comercial** = `clamp(50 + 100 × (residents/25 − nComercios) / max(residents/25, 1))`.
- **Trabajo** = `clamp(50 + 100 × (workers − jobs) / max(workers, 1))`.
- Con la ciudad inicial (50 habitantes, 1 bar) la demanda residencial y de trabajo debe salir **> 50** para que haya crecimiento al empezar.

## C. Crecimiento (`sim/growth.ts`)
`growthTick(state, map, gameSeconds, config)`, llamado en cada avance del tiempo:
- Cada `GROWTH_INTERVAL` segundos de juego (p. ej. 4 s), para cada tipo de zona con demanda > 55: hasta `k` edificios nuevos (más cuanto mayor la demanda, máx. 3 por tick) en casillas de zona vacías, **prefiriendo las más cercanas a calles y al centro del poble**.
- Edificio nuevo: `density: 1`; residencial 4–6 habitantes; comercial 3 empleos; trabajo 8 empleos; `occupancy` según la demanda; `satisfaction` inicial 60. `uid` estable.
- **Densificar**: un edificio residencial con `satisfaction > 70` durante 1 día de juego y demanda residencial > 60 sube a densidad 2 (×2 habitantes) y luego 3 (×3).
- **Vaciarse** (GDD 10.4): residencial con `satisfaction < balance.happiness.abandonBelow` durante `abandonAfterDays` días → `residents = 0` y `occupancy = 0` (el edificio queda vacío; se puede volver a ocupar si mejora).
- **Determinista**: toda aleatoriedad sale de un generador con semilla `state.randomSeed` (y un contador guardado en el propio estado o derivado del día y el tick). La misma partida produce la misma ciudad.
- Los contadores de tiempo por edificio (para densificar/vaciar) se pueden llevar en una estructura del módulo `sim` indexada por `uid`, sin cambiar `GameState`. Si crees que deben guardarse en la partida, escríbelo en `docs/CONTRACT_REQUESTS.md`.
- Devuelve qué ha cambiado (edificios nuevos, densificados, vaciados) para que la vista y la IA puedan reaccionar.

## D. Componente `DemandBars` (`ui/DemandBars.ts`)
Tres barras verticales pequeñas "R", "C", "T" (colores verde, azul y amarillo, como las zonas) con tooltip en catalán ("Residencial", "Comercial", "Treball"). API: `mount(container)`, `update(demand)`, `destroy()`. Sin frameworks.

## E. Banco de pruebas (`dev/harness.ts`)
- Añade herramientas **Residencial**, **Comercial** y **Treball** que pintan zonas arrastrando en línea recta (igual que las calles), llamando a `paintZones`.
- Un bucle que llama a `growthTick` y repinta con `view.paintZones` y `view.paintBuildings`.
- Muestra `DemandBars` y la población total.
- Botón provisional "×4" para ver crecer la ciudad rápido.

---

## Fuera de esta tarea
Conectar con la fachada `Engine` (lo hará el integrador cuando terminen esta tarea y la 005), satisfacción real de los edificios (tarea 005), tráfico (tarea 10), hitos (tarea 11).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests de: solo se pinta a ≤ 2 de una calle y sobre `grass`; cobro por casilla nueva y fallo atómico sin dinero; demanda con la ciudad inicial (R y T > 50); el crecimiento crea edificios solo en zonas del tipo correcto; determinismo (misma semilla → mismos edificios); densificación y vaciado con sus umbrales.
- [ ] En el banco de pruebas: pintar zonas junto a una calle y, a ×4, ver aparecer edificios y cambiar las barras R/C/T.
- [ ] `sim/` no importa Three.js ni usa el DOM.
- [ ] `sim/README.md` explica cada archivo y cómo probarlo.

---

## Informe de Codex
*(Rellenar al terminar: archivos, comandos, decisiones, dudas. Si puedes, una captura en `docs/tasks/img/004-crecimiento.png`.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
