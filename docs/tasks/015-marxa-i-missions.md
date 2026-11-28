# Tarea 015 — Marxa exploratòria, misiones y deshacer

**Estado:** Integrada (Claude)
**Módulos:** core (`Mission`, `GameState.missions?`, eventos `protagonistOpened`, `busLineCreated`, `walkCompleted`, `missionCompleted`), config (`missions.json` de Gemini G6 + misión de la marxa), app (`app/missions.ts`, `app/walk.ts`, `app.ts`), ui (`GameUI.ts`, `missions.css` nuevo, separado del restyle G4).

## Qué hace
- **Marxa exploratòria** (botón "🚶 Marxa"): Laia (o quien sea de `dones_nit`) camina de noche hasta casa por calles reales (~14 casillas). Se envían hasta 16 puntos con capas de noche, visibilidad e incidencias a `/api/walk`; si la IA no da puntos, una lectura local (punto más oscuro, mejor iluminado, incidencias, voreras difíciles). El recorrido se ve en el mapa con ⚠️/✅; la ficha muestra el resumen y cada punto con **"Proposar: Fanal"**, que abre la previsión de ese elemento en esa casilla (no construye solo).
- **Misiones** (13: las 12 de Gemini + "Caminar de nit"): tarjeta arriba a la izquierda (plegable) con texto, pista, progreso y recompensa. Avanzan solo con eventos reales del bus; las de un hito posterior esperan. Se guardan en la partida. **No salen en `?demo`.**
- **Desfer** (botón "↶ Desfer"): deshace la última decisión (construir, pintar, enderrocar, políticas, impuestos, preparativos, bus) restaurando el estado anterior. Solo dentro de la misma franja del día.

## Criterios
- [x] `npm run build` y `npm test` (241; los 2 de rendimiento fallan a veces en la suite completa y pasan solos). Tests: `app/missions.test.ts` (misiones y marxa).
- [x] Navegador: tarjeta de misión, marxa con ⚠️ y "Proposar: Fanal" → previsión → Confirmar → "Desfer" devuelve el dinero. Sin errores de consola.
