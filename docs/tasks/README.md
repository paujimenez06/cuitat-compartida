# Tareas

Cada tarea es un archivo `NNN-nombre.md`. El supervisor (Claude) las escribe; Codex las ejecuta y rellena su informe; el supervisor revisa e integra.

| # | Tarea | Módulos | Estado |
|---|---|---|---|
| 001 | [Contratos y esqueleto del proyecto](001-contratos-y-esqueleto.md) | core, config, backend | Integrada |
| 002 | [Mapa de Lleida y vista 3D](002-mapa-y-vista-3d.md) | config (mapa), render, engine/grid, dev | Pendiente |

**Estados:** Pendiente → En curso (Codex) → En revisión (Claude) → Integrada / Cambios pedidos.

## Flujo
1. Claude escribe la tarea y la sube a `main`.
2. Pau se la pasa a Codex: *"Haz la tarea `docs/tasks/NNN-…md` siguiendo `AGENTS.md`."*
3. Codex trabaja en la rama `task/NNN-…` (o un PR) y rellena el informe.
4. Claude revisa el diff, ejecuta los criterios de aceptación y:
   - si está bien, lo integra en `main`;
   - si no, escribe los cambios pedidos al final de la misma tarea, y vuelta al paso 2.
