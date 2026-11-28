# Tarea 033 — Rendimiento: actualizar la interfaz 1 vez por segundo y medir fps

**Estado:** Pendiente
**Ola:** 4 (después de la 030, que también toca `app.ts`). En paralelo con la **029** (y la 032).
**Carpeta de trabajo:** `~/hackeps/cuitat-033` · **Rama:** `task/033-rendiment`
**Carpetas permitidas:** `frontend/src/app.ts` (bucle principal y frecuencia de `ui.update`), `frontend/src/dev/` y `frontend/src/app/fixtures.ts` (escena `?fixture=city`), un contador de fps de desarrollo (`frontend/src/dev/fps.ts`), `docs/RENDIMENT.md` (nuevo); tests.
**No toques:** `ui/` (029 en paralelo), `render/` salvo lo imprescindible para medir (anótalo), `engine/`, `sim/`.

## Objetivo
Que el móvil vaya fluido y tener un **presupuesto medido**, base para la Lleida grande (`docs/FUTUR.md` §3, tarea 034).
Pendientes de `docs/HANDOFF.md` (medir fps reales); GDD §19 (mobile-first, ≤ 150 agentes).

## Qué hacer
1. **Interfaz a 1 Hz:** los indicadores, la felicidad, la población y el dinero se actualizan **1 vez por segundo real**, no en cada frame. Inmediato solo tras una acción del jugador (construir, velocidad, abrir panel). Mide el antes/después del tiempo de `ui.update` por segundo.
2. **Contador de fps** de desarrollo con `?fps` (esquina, media de 1 s y percentil 5 % de los últimos 10 s; también llamadas de dibujo `renderer.info.render.calls` y ms de lógica por frame).
3. **Medir** con `?fixture=city&n=400&fps` y la pestaña **visible**:
   - PC/portátil, calidad alta y baja;
   - móvil real de gama media (por la wifi, `npm run dev -- --host`), calidad baja.
   Si no hay móvil, emula con Chrome DevTools (CPU ×4 más lento) y anótalo como emulado.
4. **`docs/RENDIMENT.md`:** tabla de resultados (dispositivo, navegador, calidad, fps medio, p5, llamadas de dibujo, ms de lógica) y el **presupuesto**: ≥ 30 fps móvil, ≥ 50 fps portátil, ≤ 150 llamadas de dibujo, lógica ≤ 4 ms/frame, ≤ 150 agentes. Qué falta para cumplirlo, si algo no se cumple.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Test: con un reloj falso, 60 frames sin acción del jugador provocan 1 `ui.update`; una acción provoca una inmediata.
- [ ] `docs/RENDIMENT.md` con al menos PC alta, PC baja y móvil (real o emulado, indicado).

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
