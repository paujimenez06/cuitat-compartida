# Tarea 024 — Columna de capas, leyenda visible y capa localizada en el radio

**Estado:** Pendiente
**Ola:** 2 (después de integrar la **021**). En paralelo con 022, 023, 025, 026 y 027.
**Carpeta de trabajo:** `~/hackeps/cuitat-024` · **Rama:** `task/024-capas`
**Carpetas permitidas:** `frontend/src/ui/layers/` (y su CSS y tests), `frontend/src/render/overlays.ts` (solo colores y máscara del mapa de calor), y en `frontend/src/app.ts` **solo** el bloque del alcance de la tarea 014 (`scopeHeat`, `showScope`, capa automática por herramienta).
**No toques:** el resto de `app.ts` (lo tocan 026 y 027 en otros bloques), `render/ThreeView.ts` y `render/input.ts` (027), `render/terrain.ts` y `buildings.ts` (028), otras carpetas de `ui/`.

## Objetivo
Que al elegir una herramienta se entienda **dónde** afecta y **qué significa el color**, sin teñir todo el mapa ni tapar la leyenda.
IPO: **D4**, **H1** (gravedad 4: todo el mapa teñido y leyenda tapada), **H11** (rojo-verde). GDD §8 y §9.6.

## Qué hacer
1. **`LayerRail`** en el borde izquierdo: botón 👁 (plegado por defecto); al abrir, la columna con Soroll, Llum, Activitat, Neteja, Accessibilitat, Trànsit · Valor del sòl, Riquesa · "Veure la ciutat com…" (perspectivas). Implementa `toggleLayers()` de `GameUI` (API de la 021).
2. **`Legend`** pegada a la columna (arriba a la izquierda), **nunca** debajo de otro elemento (la tarjeta de misión se mueve o se oculta mientras hay leyenda; anótalo). Texto "menys → més" o "Pitjor · Igual · Millor".
3. **Capa localizada:** con una herramienta elegida, la capa automática y el mapa de diferencias se muestran **solo dentro del radio de efecto** del elemento (más un margen de 2 casillas, con borde difuminado). El mapa completo solo aparece si el jugador abre la capa a mano desde la columna.
4. **Colores:**
   - Diferencias: **azul `#4f9fd8` (mejor) ↔ transparente ↔ naranja `#e08a3c` (peor)** (tokens `--ui-better` / `--ui-worse`).
   - Capas secuenciales: paleta perceptualmente uniforme tipo *cividis*.
   - Las ▲▼ siguen apareciendo (no depende solo del color).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Test puro: la máscara de la capa localizada vale 0 fuera de `radio + 2` y > 0 dentro (con un parque de radio 3 en el centro de un mapa de 20 × 20).
- [ ] Test: los colores del mapa de diferencias son azul/naranja (ningún verde ni rojo puros).
- [ ] Test (`happy-dom`): con la leyenda visible, su rectángulo no se solapa con el de la tarjeta de misión ni con el panel derecho (a 1280 × 720).
- [ ] Capturas `docs/tasks/img/024-*.png`: Terrassa en la plaza (capa localizada + leyenda) y capa Soroll abierta a mano.

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
