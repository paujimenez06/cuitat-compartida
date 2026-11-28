# Tarea 002 — Mapa de Lleida y vista 3D

**Estado:** Pendiente
**Rama:** `task/002-mapa-y-vista-3d` (créala desde `main` actualizado)
**Carpetas permitidas:**
- `frontend/src/render/` (todo)
- `frontend/src/engine/grid.ts` y su test (solo este archivo del motor)
- `frontend/src/dev/` (nuevo: banco de pruebas temporal)
- `frontend/src/main.ts`, `frontend/src/style.css`, `frontend/index.html`
- `frontend/src/config/map.json` (nuevo), `frontend/src/config/index.ts`, `frontend/src/config/protagonists.json` (solo las celdas `home`, `work` y `routine[].cell`)
- `frontend/scripts/` (nuevo, si generas el mapa con un script)

**No toques** `frontend/src/core/` ni el backend. El integrador ya ha ampliado `contracts.ts` para esta tarea (`MapData` con `districts`, `riverPath` e `initialItems`, `AgentSnapshot`, `ProtagonistMarker` y el `ViewAdapter` completo).

## Objetivo
Ver **Lleida en 3D** en el navegador, moverse con ratón y dedos, **trazar calles rectas** y **colocar elementos** junto a una calle, con día/noche y mapas de calor. Todavía sin motor real: un banco de pruebas en `src/dev/` hace de motor provisional.

Referencia visual y técnica obligatoria: **`docs/prototype/lleida3d.html`** (ábrela en el navegador). Reutiliza sus ideas: suelo pintado en un canvas, río curvo dibujado encima, `InstancedMesh`, Seu Vella con geometría simple, mapa de calor como textura sobre el suelo. GDD: secciones 4, 8, 15 y 19.

---

## A. Mapa (`frontend/src/config/map.json`)
Cumple `MapData` de `contracts.ts`. Puedes generarlo con un script en `frontend/scripts/` (déjalo en el repo y documenta cómo ejecutarlo).
- **64 × 48** casillas.
- **El Segre** cruza en diagonal (como en la maqueta). `riverPath` con su línea central; las casillas de agua son `water`.
- **Turó de la Seu Vella** (`hill`, no edificable) con el landmark `seu_vella`, en la orilla de inicio.
- **Distritos** (`districts`): como mínimo *Centre Històric* (orilla `a`, al pie del turó), *La Ribera* (orilla `a`, junto al río), *Cappont* (orilla `b`) y un espacio libre para crecer en la orilla `a`. La orilla `b` **no tiene calles ni puente al empezar**.
- **Estado inicial "el poble"** (GDD 4.2): unas pocas calles rectas al pie de la Seu Vella, **~20 edificios residenciales**, **1 edificio comercial que hace de bar**, una **plaza** (casillas `park`) y algún árbol/banco en `initialItems` (ids del `catalog.json`).
- Actualiza `home`, `work` y `routine[].cell` de los 4 protagonistas iniciales (Montse, Pau, Jordi, Laia) a celdas reales del poble: Jordi vive **encima del bar**, Montse **frente a la plaza**. Los otros 4 protagonistas, en celdas libres de su futura zona (pueden quedar sobre casillas aún vacías).

## B. Utilidades de cuadrícula (`frontend/src/engine/grid.ts`)
Funciones puras, sin Three.js ni DOM, con tests en Vitest:
- `tileAt(map, cell)`, `inBounds(map, cell)`.
- `straightLine(start, end)`: casillas de la línea recta (horizontal o vertical según el eje dominante).
- `isAdjacentToRoad(roads, cell)` (4 vecinos).
- `canPlaceRoad(map, cells)` (no en `hill`; `water` solo si se permite puente) y `canPlaceItem(map, roads, items, cell, item)` (casilla libre y, si `requiresRoad`, junto a una calle).

## C. Vista 3D (`frontend/src/render/`)
Una clase (por ejemplo `ThreeView`) que **implementa `ViewAdapter` entero**. Render no decide reglas de juego: pinta lo que le pasan y avisa de toques y arrastres.
- **Cámara** tipo Skylines con `MapControls` de `three/examples/jsm`: arrastrar para mover, rueda/pinch para zoom, botón derecho / dos dedos para rotar. Límites de zoom e inclinación. `focusCell` mueve la cámara suavemente.
- **Suelo** desde `MapData` (hierba, parque, turó) + **río curvo** con `riverPath`. Distinto tono por orilla.
- **Calles** (`paintRoads`): asfalto con acera en los bordes. `avinguda` más ancha visualmente (doble línea central), `vianants` con pavimento claro, carril bici con franja de color. **Puentes** en 3D sobre el agua.
- **Edificios** (`paintBuildings`): cajas low-poly con `InstancedMesh`, color por zona (residencial cálido con tejado de teja, comercial con toldo/planta baja de color, trabajo gris azulado), altura según `density`. Ventanas iluminadas de noche (basta con color emisivo).
- **Zonas** (`paintZones`): casillas pintadas sin edificio todavía (verde, azul, amarillo semitransparente).
- **Elementos** (`paintItems`): una geometría simple para cada id del catálogo (banco, farola con halo de luz de noche, papelera, árbol, fuente, terraza con sombrillas, parada de bus, etc.). Si un id no tiene geometría propia, una caja genérica con un icono flotante.
- **Seu Vella** sobre el turó, visible desde todo el mapa.
- **Día/noche** (`setPeriod` + `setDayProgress`): luz y color del cielo continuos a lo largo del día; de noche, farolas y ventanas encendidas.
- **Mapa de calor** (`setHeatmap`): textura sobre el suelo, interpolada, con rampa de color (rojo = peor para la capa o la perspectiva).
- **Previsualización** (`showBuildPreview`): casillas resaltadas (verde válido / rojo inválido) y anillo con el radio de efecto.
- **Agentes** (`setAgents`): `InstancedMesh` por tipo (peatón: cilindro pequeño coloreado por colectivo; coche; bus alargado; bici). Máximo 150. Posición y orientación desde el snapshot.
- **Protagonistas** (`setProtagonists`): figura más grande y distinguible con su nombre en una etiqueta HTML. `showSpeechBubble`: bocadillo HTML sobre él que se oculta a los 5 s; máximo 2 a la vez (el más antiguo se cierra).
- **Alertas e incidencias** (`showAlert`, `clearAlert`, `setIncidents`): iconos HTML sobre la celda (⚠️ y el emoji del tipo de incidencia, GDD 7.2), tocables (`onAlertTap`, `onIncidentTap`).
- **Toques**: `onCellTap` solo si no ha habido arrastre (umbral ~6 px). `onStraightDrag` mientras se arrastra con una herramienta de calle (avisa con `done=false` y al soltar `done=true`); durante ese arrastre la cámara no se mueve.
- **Rendimiento** (GDD 19): `InstancedMesh` para todo lo repetido, una luz con sombras, `setQuality('low')` quita sombras y baja `pixelRatio` a 1. Objetivo ≥ 30 fps en móvil de gama media y 60 fps en portátil.
- `dispose()` libera geometrías, materiales, listeners y elementos HTML.

## D. Banco de pruebas (`frontend/src/dev/` + `main.ts`)
Temporal, **sin lógica de juego definitiva** (eso será el motor). `main.ts` carga el mapa y crea la vista; `src/dev/harness.ts`:
- Barra de botones HTML provisional: Moure, Carrer, Avinguda, Vianants, y 4–5 elementos (farola, banc, arbre, terrassa, parada de bus). Textos en catalán.
- Trazar calles con arrastre (usa `straightLine` y `canPlaceRoad` de `grid.ts`) y colocar elementos con un toque (usa `canPlaceItem`; si no se puede, un aviso).
- Botón día/noche que anima `setDayProgress`, y botón de capa que muestra un mapa de calor de prueba (ruido simple alrededor de las calles).
- ~60 agentes de prueba (peatones y algunos coches) que se mueven por las calles, y los 4 protagonistas iniciales en sus casas. Un bocadillo de prueba y una alerta de prueba sobre la plaza.
- Botón de calidad alta/baja.

---

## Fuera de esta tarea
Motor (economía, capas reales, satisfacción), simulación de zonas y tráfico, UI definitiva, IA.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan (incluidos tests nuevos de `grid.ts` y de validez del mapa: tamaño, longitud de `tiles`, landmarks y distritos dentro del mapa, casas de los protagonistas iniciales sobre edificios residenciales o comerciales).
- [ ] Se reconoce Lleida: el Segre en diagonal, la Seu Vella en su turó y el poble a sus pies; la otra orilla vacía.
- [ ] Ratón y táctil: mover, zoom y rotar funcionan (probar con la emulación táctil del navegador).
- [ ] Las calles se trazan siempre rectas; no se pueden trazar sobre el turó.
- [ ] Los elementos solo se colocan junto a una calle; si no, se avisa.
- [ ] Día/noche continuo; de noche se ven farolas y ventanas encendidas.
- [ ] Mapa de calor, agentes, protagonistas, bocadillo y alerta visibles.
- [ ] Rendimiento: ≥ 50 fps en el portátil con calidad alta (indica la cifra medida en el informe).
- [ ] `render/` no importa nada de `engine/` salvo tipos; `engine/grid.ts` no importa Three.js.
- [ ] README de `render/` y de `dev/` actualizados.

---

## Informe de Codex
*(Rellenar al terminar: archivos, comandos y resultados, fps medidos, decisiones, dudas. Añade 1–2 capturas en `docs/tasks/img/002-*.png` si puedes.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
