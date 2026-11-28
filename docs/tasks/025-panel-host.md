# Tarea 025 — PanelHost: un solo panel, ≤ 40 % en móvil, animaciones cortas

**Estado:** Pendiente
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

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
