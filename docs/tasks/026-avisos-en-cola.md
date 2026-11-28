# Tarea 026 — Avisos en cola con prioridad

**Estado:** Pendiente
**Ola:** 2 (después de integrar la **021**). En paralelo con 022, 023, 024, 025 y 027.
**Carpeta de trabajo:** `~/hackeps/cuitat-026` · **Rama:** `task/026-avisos`
**Carpetas permitidas:** `frontend/src/ui/notify/` (y su CSS y tests); en `frontend/src/app.ts` **solo** añadir el segundo argumento `{ priority }` a las llamadas `ui.notify(...)` existentes.
**No toques:** el resto de `app.ts` (024 y 027 tocan otros bloques), otras carpetas de `ui/`, `GameUI.ts`.

## Objetivo
Que ningún aviso importante se pierda tapado por otro.
IPO: **D5** (feedback; avisos en cola), **H2** (la recompensa de misión la tapa el aviso de construcción). GDD §15.1 (máximo 2 bocadillos a la vez).

## Qué hacer
1. **`Toasts`** (API de la 021: `push(text, { priority })`):
   - Prioridades: `conflict` > `reward` > `info` (por defecto `info`).
   - **Máximo 2 visibles** a la vez en PC, **1** en móvil (≤ 900 px), arriba en el centro bajo la barra de estado (UI-SPEC §2) o abajo a la izquierda en PC (como en la maqueta).
   - Cada uno dura **4 s**; uno de mayor prioridad se muestra antes que los de menor que esperan; uno igual a otro que ya está en cola no se repite (se fusiona con "×2").
   - Cola máxima de 6; si se llena, se descartan los `info` más viejos.
   - Tocar un aviso lo cierra; los de `conflict` llevan icono ⚠ y al tocarlos abren 🔔 (callback, sin tocar `NoticesPanel`).
   - `role="status"` + `aria-live="polite"`; los de conflicto `aria-live="assertive"`.
2. **`app.ts`:** pon `priority: 'reward'` a misión cumplida e hito alcanzado, y `'conflict'` a lo que avise de conflictos o desplazamientos. El resto se queda en `info`.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests puros de la cola (con reloj falso): orden por prioridad; máximo 2 (o 1 en móvil); 4 s; fusión de duplicados; descarte de `info` viejos.
- [ ] Test: una recompensa seguida de 3 avisos `info` sigue visible sus 4 s completos.
- [ ] `git diff main -- frontend/src/app.ts` solo contiene cambios en llamadas `ui.notify`.

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
