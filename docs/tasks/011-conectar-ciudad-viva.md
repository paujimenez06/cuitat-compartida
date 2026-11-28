# Tarea 011 — Conectar zonas, tráfico, buses y balance en el juego

**Estado:** Integrada
**Carpeta de trabajo:** `~/hackeps/cuitat-011` (worktree ya creado, rama `task/011-ciudad-viva` ya activa: **no cambies de rama**).
**Carpetas permitidas:**
- `frontend/src/app.ts` y `frontend/src/app/` (todo).
- `frontend/src/ui/GameUI.ts`, `frontend/src/ui/game.css`, `frontend/src/ui/README.md`.
- `frontend/src/engine/index.ts` (fachada `Engine`) y sus tests.

**No toques:** `core/`, `config/`, `render/`, `sim/`, `citizens/`, `dev/`, `ai/`, `civic/`, `engine/economy.ts`, `engine/satisfaction.ts` y el resto de `engine/`, `ui/ConflictCard.ts`, `ui/IncidentCard.ts`, `ui/PetitionCard.ts`, backend. En paralelo trabaja la **008** (`ai/`, `civic/`, `satisfaction.ts`, `getEconomy`, esas 3 tarjetas).

## Objetivo
Llevar al **juego real** (`npm run dev`) lo que hoy solo funciona en el banco de pruebas: **zonas que crecen**, **tráfico y agentes reales**, **líneas de bus y carril bici**, y el **Balanç del mandat**. Además, que las decisiones guarden su impacto para que el balance muestre quién ganó y quién perdió.

Lee primero cómo lo hace `src/dev/harness.ts` (tareas 004 y 010) y los README de `sim/` y `citizens/`. Las revisiones de las tareas 004, 006 y 010 tienen notas para esta integración.

## A. Fachada `Engine` (`engine/index.ts`)
- `buyRoad(itemId, cells, bridgeCells = [])`: pasa `bridgeCells` a la función `buyRoad` de `economy.ts` (que ya lo acepta). Así `app.ts` deja de llamar a la función exportada directamente.
- `getEconomy()` pasa `busLineCount: state.busLines.length` a `economy.getEconomy` (la opción ya existe).
- `addBikeLane(cells)`: pone `bikeLane: true` en calles existentes (no `vianants`), cobra el `cost` del ítem `bike_lane` por casilla nueva, registra la decisión y emite `roadDrawn`. Fallo atómico sin dinero.
- `annotateLastDecision(impacts)`: rellena `impacts` del último `DecisionRecord` (ver E).
- Tests de los cuatro.

## B. Orquestación de la ciudad (`app/city.ts` o similar)
Un módulo que el `app.ts` llama en cada fotograma, **sin lógica de juego nueva** (usa `sim/` y `citizens/` tal cual):
- **Crecimiento**: `growthTick` con el tiempo de juego avanzado; si cambia algo, emite `buildingsChanged` (el motor ya recalcula la felicidad) y repinta.
- **Tráfico**: el controlador de `sim/traffic.ts`, recalculado solo cuando cambian calles, edificios, líneas de bus o la franja.
- **Agentes**: `createAgentSimulation` → `update(dt)` → `view.setAgents(snapshot)` en cada fotograma.
- **Capa Trànsit y ruido**: el mapa de calor de capas usa `engine.computeLayers(period, { traffic })` con el tráfico real.
- Mantén el coste por fotograma bajo (los recálculos caros, solo cuando cambian datos).

## C. Interfaz (`ui/GameUI.ts`, `app.ts`)
- **Pestaña Zones**: quita "Disponible aviat". Residencial, Comercial y Treball se pintan **arrastrando en línea recta** (como las calles) con previsualización, coste total y confirmación; usa `paintZones` de `sim/zones.ts`. Opción "Treure zona".
- **Barras R/C/T**: monta `DemandBars` (ya existe en `ui/`) en el hueco reservado del HUD con `computeDemand`.
- **Pestaña Transport**:
  - **Línia de bus**: tocar paradas en orden (marcadas en el mapa con la previsualización), botón "Crear línia" y "Cancel·lar"; lista de líneas con "Eliminar". Usa `sim/bus.ts`. Avisa si no hay camino.
  - **Carril bici**: arrastre recto sobre calles existentes → `engine.addBikeLane`.
- **Botón "Balanç del mandat"** en el HUD o en la barra de botones: abre `MandateReview` (ya existe en `ui/`) con `buildMandateReview` desde el último balance hasta hoy. Se abre **solo cada `balance.chronicle.intervalDays` días de juego** con pausa automática (razón `mandate`) y se reanuda al pulsar "Continuar". La crónica de momento llega como `null` (la conectará la 008).
- Población del HUD = suma de residentes de los edificios.

## D. Guardado
Las líneas de bus, zonas y edificios ya están en `GameState`: comprueba que guardar y recargar mantiene zonas, edificios crecidos y líneas de bus.

## E. Impactos de las decisiones
Al **confirmar** una construcción, calle, zona, carril bici, línea de bus o política, guarda como `impacts` del `DecisionRecord` la **previsión** calculada justo antes (`forecastBuild`: un `Impact` por colectivo y por protagonista con su delta, redondeado a 1 decimal; omite los |delta| < 0,5). Para zonas y líneas de bus, que no tienen previsión, compara `computeTargets` antes y después. Así el Balanç del mandat muestra ganadores y perdedores reales.

## Fuera de esta tarea
Conflictos, asambleas, feed y crónica (008/009), balance de números (lo hará el integrador), satisfacción por recorridos reales (integrador, después de la 008).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan; `dev.html` sigue funcionando.
- [ ] En `npm run dev`: pintar zonas junto a una calle y, a ×4, ver aparecer edificios y moverse las barras R/C/T; ver peatones, coches, buses y bicis; crear una línea de bus y un carril bici; capa Trànsit con datos reales.
- [ ] El Balanç del mandat se abre con el botón y solo cada 7 días, y sus decisiones muestran colectivos que ganan y que pierden (no "<0,1").
- [ ] Guardar, recargar y continuar con zonas, edificios y líneas de bus.
- [ ] A 844 × 390 la pestaña Transport y el balance se ven bien (capturas).
- [ ] Rendimiento: ≥ 50 fps en portátil con ~60 edificios y 150 agentes (cifra en el informe).

---

## Informe de Codex
*(Rellenar al terminar. Capturas en `docs/tasks/img/011-*.png`.)*

## Revisión del supervisor

**Veredicto: ✅ Integrada en `main`** (rescatada por el supervisor).

Codex dejó el trabajo completo en su copia temporal (`/private/tmp/ciutat-011-work`) sin copiarlo a la rama ni escribir el informe. El supervisor copió los archivos permitidos, comprobó `tsc` + 145 tests en la copia y, tras fusionar con la 008, **183 tests**. Probado en el navegador: pestaña Zones con previsualización y confirmación, crecimiento a ×4 (50 → 54 habitantes), barras R/C/T, Transport, botón Balanç del mandat, sin errores de consola.
