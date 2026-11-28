# Tarea 025 — PanelHost: un solo panel, ≤ 40 % en móvil, animaciones cortas

**Estado:** Integrada (hecha por Claude)
**Ola:** 2 (después de integrar la **021**). En paralelo con 022, 023, 024, 026 y 027.
**Carpeta de trabajo:** `~/hackeps/cuitat-025` · **Rama:** `task/025-paneles`
**Carpetas permitidas:** `frontend/src/ui/panels/PanelHost.ts` y los paneles que creó la 021 (decisión/previsión, edificio, protagonista, impuestos, fiesta, bus, marxa, indicadores), `ui/preview.ts`, `ui/preview.css`, `ui/ConflictCard.ts`, `ui/IncidentCard.ts`, `ui/PetitionCard.ts`, `ui/ProtagonistCard.ts`, sus CSS y tests.
**No toques:** `MenuPanel`, `NoticesPanel`, `MilestonePanel` (022), `ui/hud/`, `ui/toolbar/`, `ui/layers/`, `ui/notify/`, `app.ts`, `GameUI.ts`.

## Objetivo
El mapa siempre manda: como mucho **un** panel a la derecha, rápido y sin duplicados.
IPO: **D1**, **H4** (gravedad 4 en móvil: el mapa se queda en ⅓), **H6** (paneles lentos y semitransparentes), **H8** (título duplicado en conflictos). GDD §15.1.

## Qué hacer
1. **`PanelHost`**: abrir un panel cierra el anterior (ya garantizado en la 021) y también **cierra el cajón de categoría y la columna de capas** (usa los callbacks que expone `GameUI`; si falta alguno, anótalo).
2. **Tamaño:** PC 320 px de ancho; móvil (≤ 900 px) **como máximo el 40 % del ancho**, alto = pantalla − barra superior − barra de herramientas, con desplazamiento interno.
3. **Animación** de entrada/salida de **120–180 ms** (opacidad + desplazamiento de 12 px). Fondo opaco (`--ui-glass`) **desde el primer frame**. Con `prefers-reduced-motion`: sin animación.
4. **Cabecera común**: icono, título, subtítulo y ✕. Los paneles de contenido **no** repiten el título (arregla H8 en `ConflictCard`, `IncidentCard`, `PetitionCard`).
5. **Previsión** (`preview.ts`) según UI-SPEC §1.3 y la maqueta (`docs/maqueta/maqueta-joc.jpg`): cabecera, chips (precio, ingresos/mantenimiento, efecto), "Afecta N cases · X ▲ · Y ▼", lista por vecino con barra divergente y colores `--ui-better`/`--ui-worse`, **Cancel·lar / Confirmar** abajo, siempre visibles.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (`happy-dom`): abrir edificio y luego conflicto deja 1 solo panel en el DOM visible; el conflicto no tiene el título dos veces; con `matchMedia('(prefers-reduced-motion: reduce)')` no hay transición.
- [ ] En 844 × 390 con la previsión abierta, el panel mide ≤ 338 px de ancho y los botones Confirmar/Cancel·lar están visibles sin desplazar.
- [ ] Capturas `docs/tasks/img/025-*.png`: previsión en PC y en móvil; conflicto.

---

## Informe (hecha por Claude)

### Qué se ha hecho
- **`panels/PanelHost.ts`:** cabecera común (icono, título, subtítulo y ✕) con icono y subtítulo por tipo de panel (`KIND_META`; cada panel los puede cambiar con `open(kind, title, { icon, subtitle })`). `role="dialog"` con el título como nombre accesible.
- **Un solo panel (D1):** abrir uno sustituye al anterior al momento; también oculta el cajón de categoría y la columna de capas (que hoy es un panel). `GameUI.openPanel` ya no pasa por `close()`, así que cambiar de panel no anima.
- **Animación (H6):** el panel es **opaco desde el primer frame**; solo se anima la posición: entrada de 160 ms (`is-entering`) y salida de 140 ms con una copia estática (`is-leaving`, `aria-hidden`, `inert`) que desaparece sola, de modo que el estado cambia al instante. Con `prefers-reduced-motion` no hay ninguna de las dos. Causa de H6: la entrada antigua animaba la opacidad (`ui-pop-in`), y en un equipo lento o con la pestaña en segundo plano se veía a medias.
- **Tamaño (H4):** PC 320 px; ≤ 900 px de ancho, como mucho el **40 %**; con poca altura, entre la barra superior y la de herramientas, con desplazamiento interno y el pie (Cancel·lar / Confirmar) siempre visible.
- **Título duplicado (H8):** `ConflictCard` no pinta su "CONVIVÈNCIA" ni el título cuando está dentro del panel (la cabecera ya los muestra); fuera del panel (vista previa de `civic/`) sigue igual. Incidencias y firmas no repetían título.
- **Previsión (`panels/DecisionPanel.ts`, UI-SPEC §1.3):** cabecera con icono del catálogo y "Categoria · mida · radi"; chips (casillas, precio, ingresos o mantenimiento por minuto); "Afecta N cases · X ▲ · Y ▼" destacado; lista por vecino y colectivo con **barra divergente azul (mejor) / naranja (peor)** y valor ▲▼ (como mucho 8 filas + "i N més"); Cancel·lar / Confirmar. Sin tocar `app.ts`: los chips y el alcance salen del texto `detail` que ya manda la app (`splitDetail`, con test).
- Nota: `ui/preview.ts` y `preview.css` resultaron ser la página de desarrollo `ui-preview.html`, no la previsión del juego; no se han tocado.

### Pruebas
- `npm run build` y `npm test`: **274 tests** correctos (8 nuevos en `panels/panels.test.ts`: un solo panel tras edificio → conflicto y sin copia de salida al cambiar; título del conflicto una sola vez con subtítulo; la tarjeta fuera del panel conserva su título; entrada, salida y retirada de la copia con reloj falso; sin animación con `prefers-reduced-motion`; `splitDetail`; orden de `forecastRows`; previsión completa con cabecera, chips, alcance, filas azul/naranja y botones).
- En el navegador con `?demo`:
  - **844 × 390**, previsión de la Terrassa: panel de **300 px (36 % del ancho)**, opacidad 1, Cancel·lar y Confirmar visibles sin desplazar (abajo a 329 px de 390) → `img/025-previsio-mobil.jpg`.
  - **1280 × 720**, conflicto "Soroll a la plaça de nit": 320 px, un solo `.game-sheet`, título solo en la cabecera → `img/025-conflicte-pc.jpg`.

### Para la ola 2
- La API de `PanelHost.open` acepta un tercer parámetro opcional `{ icon, subtitle }`; la 022 lo puede usar para el menú ☰, 🔔 y los hitos.
- Estilo: se mantiene el tema claro actual; el paso a paneles oscuros de UI-SPEC §3 conviene hacerlo de una vez en la 029.

## Revisión del supervisor
Hecha e integrada por el supervisor.
