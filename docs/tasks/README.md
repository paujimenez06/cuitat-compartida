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


## Tanda IPO — interfaz limpia, accesible y medida (Codex)

Base: `docs/ipo/IPO.md` (hallazgos H1–H14, decisiones D1–D10), `docs/ipo/UI-SPEC.md`, `docs/JURAT.md`. Prompt para Codex: `docs/CODEX_PROMPT.md`.

| # | Tarea | Ola | Archivos principales | IPO | Estado |
|---|---|---|---|---|---|
| 021 | [Partir GameUI en componentes + tests de DOM](021-ui-componentes.md) | 1 | `ui/**`, `package.json` (happy-dom) | D1, H5 | Integrada (Claude) |
| 028 | [Mapa y luz: huerta, cámara inicial, noche, tejados](028-mapa-y-luz.md) | 1 | `render/terrain.ts`, `render/buildings.ts`, `ThreeView.ts` (luz) | D9, H3 | Integrada (Codex + ajuste) |
| 022 | [Barra de estado 44 px, ☰ y 🔔](022-barra-estado-menu-avisos.md) | 2 | `ui/hud/`, `ui/panels/{Menu,Notices,Milestone}Panel.ts` | D2, D3, H5, H10 | Integrada (Codex) |
| 023 | [Barra de herramientas, cajón y Properament](023-barra-herramientas-cajon.md) | 2 | `ui/toolbar/`, `ui/DemandBars.ts` | D3, D10, H7, H9 | Integrada (Codex) |
| 024 | [Capas, leyenda y capa localizada](024-capas-leyenda-localizada.md) | 2 | `ui/layers/`, `render/overlays.ts`, `app.ts` (bloque alcance) | D4, H1, H11 | Integrada (Codex) |
| 025 | [PanelHost: un solo panel](025-panel-host.md) | 2 | `ui/panels/PanelHost.ts` + paneles, `preview.ts`, tarjetas | D1, H4, H6, H8 | Integrada (Claude) |
| 026 | [Avisos en cola con prioridad](026-avisos-en-cola.md) | 2 | `ui/notify/`, `app.ts` (solo `ui.notify`) | D5, H2 | Integrada (Codex) |
| 027 | [Cámara con teclado, atajos y gestos](027-camara-y-atajos.md) | 2 | `render/input.ts`, `ThreeView.ts` (cámara), `app/shortcuts.ts` | D6, H12 | Integrada (Claude) |
| 030 | [Ritmo sin cortes y feedback después](030-ritmo-y-feedback.md) | 3 | `engine/index.ts`, `app.ts`, `render/overlays.ts`, `ui/notify/Celebration.ts` | D5, D8, H13, H14 | Integrada (Claude) |
| 031 | [Transparencia IA, informe imprimible, taller](031-transparencia-ia-y-taller.md) | 3 | `ui/ai/`, tarjetas, `AssemblyChat`, `MandateReview`, `ai/`, `docs/TALLER.md` | JURAT E1, E3 | Integrada (Claude) |
| 029 | [Accesibilidad WCAG 2.2 AA](029-accesibilidad.md) | 4 | `ui/**` (CSS, ARIA), `SettingsPanel` | D7, H11, JURAT E2 | Integrada (Claude) |
| 033 | [Rendimiento: UI a 1 Hz y fps medidos](033-rendimiento.md) | 4 | `app.ts` (bucle), `dev/`, `docs/RENDIMENT.md` | — | Integrada (Claude-033) |
| 036 | [Rendimiento del motor: capas y satisfacción no en cada frame](036-rendiment-motor.md) | 2–3 | `engine/` | — (RENDIMENT) | Integrada (Claude) |
| 032 | [Tests de interfaz en navegador](032-tests-de-interfaz.md) | 4–5 | `e2e/`, `playwright.config.ts` | D1, D2, D7, H4, H5 | Integrada (Claude) |

### Paralelismo y orden
- **Ola 1:** 021 ‖ 028. (La 021 bloquea toda la ola 2.)
- **Ola 2** (cuando 021 y 028 estén en `main`): 022 ‖ 023 ‖ 024 ‖ 025 ‖ 026 ‖ 027 — seis a la vez, cada una en su carpeta de `ui/`.
  - **Único archivo compartido:** `app.ts`, en bloques distintos (024: alcance; 026: llamadas `ui.notify`; 027: instalar atajos). Integrar en este orden: **024 → 026 → 027**; los conflictos, si los hay, son de pocas líneas.
  - 024 y 027 comparten carpeta `render/` pero no archivos (`overlays.ts` vs `input.ts` + `ThreeView.ts`).
- **Ola 3:** 030 ‖ 031.
- **Ola 4:** 029 ‖ 033; la 032 se puede escribir a la vez, pero **se integra la última**.
- Ruta crítica: 021 → (ola 2) → 030/031 → 029 → 032.

## Sistema de carreteras

| # | Tarea | Módulos | Estado |
|---|---|---|---|
| 037 | [Carreteras: bugs, semáforos, tráfico realista y alertas](037-sistema-carreteres.md) | render, sim, citizens, app, ui/notify | Integrada (Claude) |

## Después de la tanda IPO

| # | Tarea | Módulos | Estado |
|---|---|---|---|
| 034 | [Lleida gran](034-lleida-gran.md) (antes 021) | scripts, config/map, engine/layers, render, sim | Pendiente |
| 035 | [Relieve y laderas (desniveles suaves)](035-relleu.md) (antes 022) | core, scripts, engine, render | Pendiente |

Plan general para la Lleida real y la app: `docs/FUTUR.md`.
