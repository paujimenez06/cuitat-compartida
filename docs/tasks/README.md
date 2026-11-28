# Tareas

Cada tarea es un archivo `NNN-nombre.md`. El supervisor (Claude) las escribe; Codex las ejecuta y rellena su informe; el supervisor revisa e integra.

| # | Tarea | Módulos | Estado |
|---|---|---|---|
| 001 | [Contratos y esqueleto del proyecto](001-contratos-y-esqueleto.md) | core, config, backend | Integrada |
| 002 | [Mapa de Lleida y vista 3D](002-mapa-y-vista-3d.md) | config (mapa), render, engine/grid, dev | Integrada |
| 003 | [Motor: estado, tiempo, economía y capas](003-motor-tiempo-economia-capas.md) | engine (excepto grid.ts) | Integrada |
| 007 | [IA en el backend](007-ia-backend.md) | backend | Integrada |
| 005 | [Satisfacción, barras, indicadores y perspectivas](005-satisfaccion-barras-perspectivas.md) | engine (excepto grid.ts), ui | Integrada |
| 004 | [Zonas, demanda y crecimiento](004-zonas-y-crecimiento.md) | sim, dev, ui/DemandBars | Integrada |
| 006 | [Interfaz completa y juego conectado](006-interfaz-y-juego-conectado.md) | app, ui, main | Integrada |
| 008 | [Cliente de IA, conflictos, incidencias y organización ciudadana](008-ia-conflictos-incidencias.md) | ai, civic, tarjetas de ui | Integrada |
| 010 | [Rutas, tráfico, agentes, buses y Balanç del mandat](010-trafico-buses-y-balance.md) | sim, citizens, engine/layers, ui/MandateReview, dev | Integrada |
| 011 | [Conectar zonas, tráfico, buses y balance en el juego](011-conectar-ciudad-viva.md) | app, ui/GameUI, engine/index | Integrada |
| 009 | [Asambleas vecinales](009-asambleas.md) | ai/assembly, civic/assembly, ui/AssemblyChat | Integrada (supervisor) |

**Hecho:** pasada de balance y progresión de hitos (ver `docs/BALANCE.md`). **Demo lista:** guion y checklist en `docs/DEMO.md` (`http://localhost:5173/?demo`).

**Estados:** Pendiente → En curso (Codex) → En revisión (Claude) → Integrada / Cambios pedidos.

## Flujo
1. Claude escribe la tarea y la sube a `main`.
2. Pau se la pasa a Codex: *"Haz la tarea `docs/tasks/NNN-…md` siguiendo `AGENTS.md`."*
3. Codex trabaja en la rama `task/NNN-…` (o un PR) y rellena el informe.
4. Claude revisa el diff, ejecuta los criterios de aceptación y:
   - si está bien, lo integra en `main`;
   - si no, escribe los cambios pedidos al final de la misma tarea, y vuelta al paso 2.

## Fase 2 — Ciudad tipo Skylines (tanda 1, en paralelo)

| # | Tarea | Módulos | Estado |
|---|---|---|---|
| 012 | [Reglas de construcción tipo Skylines y Enderrocar](012-construccion-skylines-y-enderrocar.md) | sim, engine, app, ui/GameUI | Integrada (Claude) |
| 013 | [Edificios variados por nivel y mobiliario en la acera](013-edificios-variados-y-acera.md) | render | Integrada (Claude) |
| 018 | [Mapa de Lleida de 96 × 72](018-mapa-96x72.md) | scripts, config/map, demo | Integrada (Claude) |
| 014 | [Ver el alcance e iconos de problema](014-ver-el-alcance.md) | core, engine/scope, render, app, ui | Integrada (Claude) |
| 015 | [Marxa exploratòria, misiones y deshacer](015-marxa-i-missions.md) | app/missions, app/walk, ui | Integrada (Claude) |
| 016 | [Catálogo urbano y monumentos](016-cataleg-i-monuments.md) | config/catalog, render/monuments, app/build, ui | Integrada (Claude) |
| 019 | [Calendario y fiestas de Lleida](019-calendari-i-festes.md) | core, engine/calendar, ui, ai/director, config/events | Integrada (Claude) |
| final | [Integración, balance y demo](final.md) | balance, demo, docs | Integrada (Claude) |
| 020 | [Economía: valor del suelo, alquileres, riqueza e impuestos](020-economia.md) | core, engine/land, sim, ui, ai/director, backend | Integrada (Claude) |

Siguientes (tanda 2): 020 economía (valor del suelo, alquileres, salarios, riqueza, impuestos), 019 calendario y fiestas de Lleida, 016 catálogo urbano y monumentos. Tanda 3: 014 ver el alcance e iconos de problema, 015 marxa exploratòria y misiones.


## Después de la final

| # | Tarea | Módulos | Estado |
|---|---|---|---|
| 021 | [Lleida gran](021-lleida-gran.md) | scripts, config/map, engine/layers, render, sim | Pendiente |
| 022 | [Relieve y laderas (desniveles suaves)](022-relleu.md) | core, scripts, engine, render | Pendiente |
