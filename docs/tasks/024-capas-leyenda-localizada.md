# Tarea 024 — Columna de capas, leyenda visible y capa localizada en el radio

**Estado:** Integrada (Codex)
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
- [x] `npm run build` y `npm test` pasan.
- [x] Test puro: la máscara de la capa localizada vale 0 fuera de `radio + 2` y > 0 dentro (con un parque de radio 3 en el centro de un mapa de 20 × 20).
- [x] Test: los colores del mapa de diferencias son azul/naranja (ningún verde ni rojo puros).
- [x] Test (`happy-dom`): con la leyenda visible, su rectángulo no se solapa con el de la tarjeta de misión ni con el panel derecho (a 1280 × 720).
- [x] Capturas `docs/tasks/img/024-*.png`: Terrassa en la plaza (capa localizada + leyenda) y capa Soroll abierta a mano.

---

## Informe de Codex

Implementado en `~/hackeps/cuitat-024`, siempre en `task/024-capas`. Inicio y consultas
registrados al final de `~/hackeps/COORDINACION.txt`, sin incluir ese archivo en git.
Commit de implementación `bc77240`; `git merge main --no-edit` incorporó `5538918`
(incluye 027) sin conflictos, creando `a1e6c9a`. No se ha hecho commit en `main`.

### Archivos y comportamiento

- `frontend/src/ui/layers/LayerRail.ts`, `layer-rail.css`: columna izquierda plegada
  por defecto, botón 👁, las ocho capas y perspectivas por colectivo/protagonista.
  Selección exclusiva con los eventos existentes y estado conservado al plegar.
- `Legend.ts`, `legend.css`: leyenda junto a la columna, escala cividis
  «Menys → Més» y diferencias naranja/transparente/azul «▼ Pitjor · Igual · ▲ Millor».
  Usa `--ui-better` y `--ui-worse`. La misión **se oculta temporalmente** mientras
  hay leyenda o columna abierta; reaparece al cerrarlas y no pierde su progreso.
  No se modifica `MissionCard` ni `PanelHost`.
- `frontend/src/ui/GameUI.ts`: solo montaje y cableado de LayerRail a
  `toggleLayers()`, `closeAll()` y `update()`. La columna no utiliza el panel derecho.
- `frontend/src/render/overlays.ts`: helpers puros `localizedMask`, `heatColor`,
  `heatPixels` y tipo local `MaskedHeatmap`. Máscara de opacidad completa en el radio,
  desvanecimiento smoothstep en las dos casillas adicionales y cero desde radio + 2.
  Varios centros unen sus alcances. El agua permanece transparente.
- `frontend/src/render/terrain.ts`: solo import del helper y sustitución del
  coloreado/alfa de `HeatOverlay.paint`. El renderer real estaba aquí, no en
  `overlays.ts`: **Claude-021 autorizó este bloque en coordinación a las 21:44**.
  Sin cambios en terreno, huerta, ocupación, geometría ni cámara.
- `frontend/src/app.ts`: solo bloque 014 (alcance, mapa de diferencias y capa
  automática) e imports necesarios. La herramienta no pinta la ciudad sin destino;
  al previsualizar se enmascara la diferencia en la franja de mayor cambio.
  Solo una selección manual de capa/perspectiva muestra el mapa completo y tiene
  prioridad sobre la previsión automática. Se conservan las marcas ▲▼.
- Tests nuevos en `ui/layers/heatmap.test.ts`, `LayerRail.test.ts`,
  `tool-layer.test.ts` y README de la carpeta. Actualizado exclusivamente el test
  antiguo de `toggleLayers` en `ui/components.test.ts`, **autorizado a las 21:44**:
  ahora comprueba la columna izquierda en lugar del selector dentro del panel derecho.
- Cuatro capturas `docs/tasks/img/024-{terrassa-localitzada,terrassa-mobil,soroll-manual,soroll-mobil}.png`,
  actualizadas después de incorporar `main`.

### Comprobaciones

- `cd frontend && npm run build`: correcto antes y después del merge; persiste
  el aviso previo de Vite por el bundle principal superior a 500 kB.
- `cd frontend && npm test`: **286 correctas, 1 omitida previa** antes del merge;
  **301 correctas, 1 omitida previa**, 39 archivos, después del merge.
- `npm test -- src/ui/layers`: **12 correctas**. Incluye parque de radio 3 en
  20×20, varios centros, azul/naranja exactos, transparencia, rampa secuencial,
  controles, restauración de misión y arranque real con vista simulada:
  herramienta sin capa global → previsión con máscara → selección manual sin máscara.
- Happy-dom no tiene motor de layout. Su test deriva rectángulos fijos del CSSOM
  real y verifica misión oculta/restaurada y separación del panel derecho; no usa
  sus rectángulos vacíos como prueba de separación. Se complementó con medidas
  **reales de `getBoundingClientRect()` en Chrome**, a 1280×720 y 844×390.
- Chrome/WebGL a 1280×720: leyenda plegada `(64,104,224,75)`, con columna abierta
  `(200,104,224,75)`; panel derecho `(948,104,320,486.5)`. La misión tiene
  `display:none`, rectángulo cero y reaparece al quitar capa/columna. Sin solapamientos.
- A 844×390: leyenda de terraza `(64,90,180,71)`, panel `(538,90,300,246)`;
  con columna abierta, leyenda en `x=180`. Columna desplazable y controles de 44 px.
- Captura de la textura 2D realmente enviada a WebGL: la previsión de terraza
  colorea **25 de 6912 texels** (centro de casilla 15,23); el resto queda transparente.
  Al abrir Soroll a mano sí se pinta toda la ciudad. Leyendas correctas en ambos casos.
- Tras el merge, prueba de tecla **L** de la 027: abre la columna correctamente.
  No hubo errores JavaScript de la página durante las pruebas.
- `ANTHROPIC_API_KEY='' DEMO_MODE=false RECORD_DEMO=false /Users/paujimenezmoreno/hackeps/cuitat-compartida/backend/.venv/bin/python -m pytest -q -p no:cacheprovider`
  desde `backend/` usando la ruta absoluta del entorno existente: **82 correctas**,
  sin modificar backend. `git diff --check`: correcto.

### Decisiones y límites

- Sin cambio de contratos ni dependencias. La máscara es un dato opcional local
  del render y no se guarda en la partida. La paleta numérica secuencial representa
  cantidad; ruido/tráfico mantienen el significado «más ruido/tráfico», sin invertirla.
- Antes de señalar una casilla no existe un centro de alcance: se mantiene el mapa
  limpio. La selección manual conserva su prioridad incluso al cambiar de herramienta.
- No se tocaron los bloques de avisos/atajos/bucle de `app.ts`; el merge conserva
  los cambios de la 027 y su retirada del listener antiguo de Escape de GameUI.
- La comprobación visual usó Chrome headless local, ya que el navegador integrado
  no estaba disponible en este chat. Las capturas son del juego real con `?demo`.
- `frontend/node_modules` era un enlace preexistente sin seguimiento; se conserva
  y queda fuera de los commits. README e imágenes auxiliares autorizados en coordinación.

## Revisión del supervisor
Revisada e integrada por Claude-021 (sin conflictos con 025, 027 y 031).
- Código correcto: con una herramienta elegida y sin casilla destino no se tiñe el mapa (H1); la previsión usa la diferencia enmascarada al radio + 2; solo la selección manual de la columna muestra la capa completa. Azul/naranja y cividis en `heatPixels` (H11).
- Comprobado en `main` con `?demo` a 1280 × 720: Terrassa → leyenda «Canvi · Soroll ▼ Pitjor · Igual · ▲ Millor» arriba a la izquierda junto a 👁 (x 64, y 104), panel a x 960, sin solaparse; sin errores en consola. 335 tests en `main`.
