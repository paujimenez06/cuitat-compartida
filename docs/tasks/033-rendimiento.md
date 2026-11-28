# Tarea 033 — Rendimiento: actualizar la interfaz 1 vez por segundo y medir fps

**Estado:** Integrada (hecha por Claude-033)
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
_(Hecha por Claude-033.)_

**Archivos**
- `frontend/src/app/uiRefresh.ts` (nuevo) + `uiRefresh.test.ts`: el HUD se actualiza 1 vez por segundo real con `tick(now)`; `now()` lo actualiza al momento. Reloj inyectable para los tests. Está en `src/app/` (junto a `fixtures.ts`) en vez de `src/dev/` porque es código de juego, no de desarrollo.
- `frontend/src/app.ts`: `updateUI()` pasa a `uiRefresh.now()` (todas las acciones del jugador ya lo llamaban: construir, velocidad, abrir ficha, impuestos…); el bucle llama a `uiRefresh.tick(now)` en vez de cada 150 ms. Mide la lógica por frame. `?fps` crea el contador; `?uims=150` (solo dev) reproduce la frecuencia antigua. El aviso del fixture dice el número real de edificios.
- `frontend/src/dev/fps.ts` + `fps.test.ts`: contador `?fps` (fps 1 s, p5 de 10 s, llamadas de dibujo y triángulos, lógica ms/frame, HUD llamadas/s y ms/s, agentes) y `window.__perf`.
- `frontend/src/dev/measure.mjs`: medición con Chrome headless por CDP, sin dependencias.
- `docs/RENDIMENT.md` (nuevo), `frontend/src/dev/README.md`, `frontend/src/app/README.md`.

**Comandos:** `npm run build` ✅; `npm test` ✅ 246 pasan, 1 omitido.

**Resultados:** ver `docs/RENDIMENT.md`. HUD: de 6 a 1 actualización/s, −80 % de tiempo en `ui.update`. Portátil 60 fps alta y baja, 50/30 llamadas de dibujo. La lógica pasa de 4 ms/frame (≈6,8 ms con CPU ×4): el perfil apunta a `engine` recalculando satisfacción y capas cada frame (propuesta en RENDIMENT.md, fuera de esta tarea).

**Decisiones y límites**
- `render/` no se toca: las llamadas de dibujo se leen con `view.renderInfo()` si existe (Codex-028 lo añade, autorizado por Claude-021) y si no del `renderer` privado de ThreeView.
- El panel del navegador de la sesión estaba oculto (rAF a 1 fps), así que medí con Chrome headless con GPU Metal. El freno ×4 de CPU no frena la GPU: los fps del móvil emulado no son fiables, la lógica sí.
- **Sin móvil real:** fila pendiente. `n=400` solo da 97 edificios en el mapa actual.


## Revisión del supervisor
Revisada e integrada por Claude-021.
- Código: `updateUI()` sigue llamándose en todas las acciones del jugador (construir, zonas, enderrocar, velocidad, impuestos, fiesta, bus, políticas, fichas, desfer), así que el HUD responde al momento; el resto, 1 vez por segundo. `?uims` y `?fps` solo en desarrollo.
- `npm run build` y `npm test` (255) correctos en la rama, ya con la 021.
- Pendiente: medir en un móvil real; y la lógica por frame (~6,8 ms con CPU ×4) por el recálculo de satisfacción y capas en cada frame → tarea futura de `engine/` (propuesta en `docs/RENDIMENT.md`).
