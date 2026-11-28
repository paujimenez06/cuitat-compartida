# Tarea 014 — Ver el alcance e iconos de problema

**Estado:** Integrada (Claude)
**Módulos:** core (contratos), engine (`scope.ts`, `forecast.ts`), render (`ThreeView.ts`, `terrain.ts`), app (`app.ts`, `app/decisions.ts`), ui (`GameUI.ts`), `style.css`.

## Objetivo
Que antes de confirmar se vea **a quién** afecta una decisión y, sin construir, **por qué** la gente no está contenta.

## Qué hace
- **Capa automática:** al elegir una herramienta se abre la capa que más cambia (terraza → Soroll, fanal → Llum, calle → Trànsit). Se cierra al dejar la herramienta si la abrió ella.
- **Mapa de diferencias:** en la previsión, verde = mejor y rojo = peor, transparente donde no cambia, en la franja del día en que más cambia esa capa (una terraza, de noche). Leyenda "Canvi · …".
- **▲▼ sobre casas y vecinos:** las 40 casas que más cambian (≥ 0,5 puntos) y los protagonistas afectados ("Montse ▼").
- **Resumen:** "Afecta 34 cases: 20 ▲ · 14 ▼" en la ficha de la decisión (también al enderrocar).
- **Iconos de problema:** sobre las 25 casas con satisfacción < 50, el icono de su causa principal (🔊 soroll, 🌑 foscor, 🗑️ brutícia, 🚶 accessos o trànsit, 🏪 poca vida, 💶 lloguer). Se ocultan mientras se construye. Se recalculan cada 3 s.
- **"Per què no estan contents?"** en la ficha de edificio: las 3 causas principales (necesidad no cubierta × lo que les importa a sus vecinos, más el alquiler si no pueden pagarlo).

## Contratos nuevos
`Heatmap.diverging?`, `MapMarker`, `ViewAdapter.setMarkers(group, markers)`. `BuildForecast.buildings?` y `.period?` (engine).

## Criterios
- [x] `npm run build` y `npm test` (232) pasan; tests en `engine/scope.test.ts`.
- [x] Navegador (`?demo`, paso 1): capa Soroll abierta sola, "Afecta 3 cases: 0 ▲ · 3 ▼", ▼ sobre las casas y "Montse ▼". Sin errores de consola.

## Informe (Claude)
Hecho. Pendiente de ver en la demo: los iconos de problema solo aparecen si hay casas por debajo de 50 (la demo empieza tranquila); la mancha roja de la terraza es pequeña porque su radio es 2.
