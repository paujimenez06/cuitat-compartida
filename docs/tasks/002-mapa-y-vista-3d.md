# Tarea 002 — Mapa de Lleida y vista 3D

**Estado:** Integrada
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
- [x] `npm run build` y `npm test` pasan (incluidos tests nuevos de `grid.ts` y de validez del mapa: tamaño, longitud de `tiles`, landmarks y distritos dentro del mapa, casas de los protagonistas iniciales sobre edificios residenciales o comerciales).
- [x] Se reconoce Lleida: el Segre en diagonal, la Seu Vella en su turó y el poble a sus pies; la otra orilla vacía.
- [ ] Ratón y táctil: mover, zoom y rotar funcionan (probar con la emulación táctil del navegador).
- [x] Las calles se trazan siempre rectas; no se pueden trazar sobre el turó.
- [x] Los elementos solo se colocan junto a una calle; si no, se avisa.
- [x] Día/noche continuo; de noche se ven farolas y ventanas encendidas.
- [x] Mapa de calor, agentes, protagonistas, bocadillo y alerta visibles.
- [x] Rendimiento: ≥ 50 fps en el portátil con calidad alta (indica la cifra medida en el informe).
- [x] `render/` no importa nada de `engine/` salvo tipos; `engine/grid.ts` no importa Three.js.
- [x] README de `render/` y de `dev/` actualizados.

---

## Informe de Codex

Trabajo implementado en `task/002-mapa-y-vista-3d`, creada desde `main` actualizado. Pendiente una comprobación manual: emulación multitáctil real; su criterio se mantiene sin marcar. No se integra en `main` ni se hace push.

### Implementación
- Mapa determinista de 64×48: Segre curvo diagonal, turó no edificable, Seu Vella, Centre Històric, La Ribera, Cappont vacío y espacio de crecimiento. 20 viviendas y un bar suman 50 residentes; 81 casillas de calle conectadas, plaza y 18 elementos iniciales, todos en la orilla a. Ningún puente inicial.
- Jordi vive y trabaja en el bar. Montse vive frente a la plaza, separada por una calle. Las celdas de los 4 protagonistas iniciales corresponden a edificios reales; las de los 4 futuros quedan libres. Solo se han cambiado `home`, `work` y `routine[].cell` de sus perfiles.
- Helpers puros para límites, lectura de tiles, líneas dominantes, adyacencia, puentes opcionales y ocupación del tamaño completo de elementos. `render` no importa `engine`; `grid.ts` no importa Three.js ni DOM.
- `ThreeView` implementa todo el adaptador: MapControls, foco suave, suelo canvas, río curvo, Seu Vella procedural, calles/avenidas/vianants/carril bici, puentes elevados, edificios por zona/densidad con tejados y ventanas, zonas transparentes, mobiliario, iluminación continua, heatmap interpolado, preview/radio, agentes, protagonistas, bocadillos, alertas e incidencias tocables, calidad y liberación de recursos.
- Instancing con buffers reutilizables y geometrías/materiales compartidos. Una luz con sombras, máximo 150 agentes por snapshot; calidad baja sin sombras y pixelRatio 1. La calidad alta limita pixelRatio a 1.75.
- Banco de pruebas desechable: nueve herramientas, construcción por arrastre/toque, avisos, conmutadores de noche/ruido/calidad/puentes y 60 agentes de muestra. No hay economía, IA, simulación real de tráfico ni UI definitiva.

### Archivos
- Creado: `frontend/scripts/README.md`.
- Creado: `frontend/scripts/generate-map.mjs`.
- Modificado: `frontend/src/config/index.ts`.
- Creado: `frontend/src/config/map.json`.
- Modificado: `frontend/src/config/protagonists.json`.
- Creado: `frontend/src/dev/README.md`.
- Creado: `frontend/src/dev/harness.ts`.
- Creado: `frontend/src/engine/grid.test.ts`.
- Creado: `frontend/src/engine/grid.ts`.
- Modificado: `frontend/src/main.ts`.
- Modificado: `frontend/src/render/README.md`.
- Creado: `frontend/src/render/ThreeView.ts`.
- Creado: `frontend/src/render/input.test.ts`.
- Creado: `frontend/src/render/input.ts`.
- Creado: `frontend/src/render/instances.ts`.
- Creado: `frontend/src/render/models.ts`.
- Creado: `frontend/src/render/overlays.ts`.
- Creado: `frontend/src/render/terrain.ts`.
- Modificado: `frontend/src/style.css`.
- Creado: `docs/tasks/img/002-dia.png`.
- Creado: `docs/tasks/img/002-nit-mobil.png`.
- Modificado: `docs/tasks/002-mapa-y-vista-3d.md` (estado, criterios e informe; sección del supervisor conservada).

### Comandos y resultados
- `git pull` en `main`: `Already up to date.`; `git switch -c task/002-mapa-y-vista-3d`: rama creada.
- `node scripts/generate-map.mjs`: correcto; genera 64×48, 21 edificios y 81 calles. Repetición con SHA-256: JSON idénticos. Comparación profunda de perfiles: ninguna diferencia fuera de las celdas permitidas.
- `npm run build`: correcto (TypeScript estricto y Vite). El bundle avisa de ~661 kB, ~161 kB gzip; no es un error de compilación.
- `npm test`: 22 pruebas correctas en 4 archivos. Incluye 11 pruebas de grid/mapa y 5 de entrada: proyección, umbral de toque, arrastre táctil sintético, cancelación al aparecer un segundo dedo y limpieza de listeners.
- `backend/.venv/bin/pytest -p no:cacheprovider` desde backend: 27 pruebas correctas, sin cambios de código en backend.
- `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`: arranque correcto. La maqueta obligatoria `docs/prototype/lleida3d.html` se abrió en el navegador mediante un servidor local, y se reutilizaron su enfoque de suelo canvas, río, instancias, landmark y heatmap.
- Comprobaciones visuales y de interacción en el navegador local: arrastrar con Moure desplaza las etiquetas/cámara; rueda acerca; Ctrl+flecha gira mediante MapControls; tocar un protagonista enfoca suavemente. Seleccionar Carrer y arrastrar diagonalmente construyó una línea de 6 casillas (81→87 calles), manteniendo la cámara durante el trazado. Un intento sobre agua sin permiso fue rechazado.
- Farola lejos de calles: aviso y 18 elementos sin cambios; farola junto al nuevo tramo: 18→19 elementos. Día/noche: cielo gradual, halos y ventanas encendidas. Capa de ruido y leyenda visibles. Calidad baja: canvas de 844 píxeles para 844 CSS px (pixelRatio 1). Tres clics de protagonistas dejan 2 bocadillos; después caducan y quedan 0. Alerta de la plaza responde al toque.
- Layout comprobado a 1280×720 y 844×390. Las capturas adjuntas corresponden a esas resoluciones. Se restauró el tamaño del navegador al terminar.
- Rendimiento observado en primer plano: **60.0 fps** en las muestras repetidas de calidad alta, tanto a 1280×720 como a 844×390, con 60 agentes y sombras. Medido por el contador de rAF de ventanas de ~1 s; no es un benchmark de un móvil físico.
- Verificación de imports, alcance y secretos, más `git diff --check`: correctos. Se guardan dos commits en la rama: `map: add Lleida starter map and grid helpers` y `render: add instanced city view and development harness`.

### Decisiones
- Geografía ilustrativa hecha a mano, inspirada en la maqueta; no utiliza datos externos/OSM. El mapa lógico sigue siendo la verdad para la colocación, y el río canvas es la presentación curva. Los desbloqueos y cobros se omiten en este banco de pruebas.
- Permiso de puentes explícito en `canPlaceRoad(..., allowBridge = false)` y checkbox provisional. El coste mostrado de cruce es informativo (1500 por casilla de agua); el motor deberá definir el cobro real. La vista solo dibuja los snapshots que recibe.
- Como el contrato no expone una herramienta activa, el caller se suscribe a `onStraightDrag` solo mientras está seleccionada una herramienta de calle, y se desuscribe al cambiar. No se ha modificado `core` ni se necesita petición de contrato. Un segundo puntero cancela el trazado; la cámara conserva el manejo nativo de MapControls.
- El harness mantiene una máscara temporal de ocupación y usa el catálogo como argumento opcional para detectar footprints de elementos anteriores. Las previsualizaciones de objetos se muestran al toque; las de calle durante todo el arrastre. No pretende ser la UI de confirmación definitiva.
- Los protagonistas son marcadores agrandados sobre el tejado cuando su posición coincide con un edificio, para que no queden enterrados dentro de la geometría. Se conserva su coordenada lógica. La muestra de agentes usa paseos ortogonales sembrados y respeta movimiento reducido.
- Se usa `PCFShadowMap`, compatible con la versión instalada de Three.js (el preset antiguo de la maqueta ya no existe). No se han añadido dependencias. Prettier se ejecutó solo como herramienta temporal, sin modificar package.json ni el lockfile.
- Los archivos se prepararon en una copia temporal debido a los permisos del chat; se trasladaron solo las rutas permitidas y se repitieron generación, build, tests frontend y pytest en el repo real antes de los commits.

### Límites y comprobación pendiente
- La herramienta de navegador disponible permite viewport, ratón y teclado, pero **no ofrece emulación multitáctil**. Por eso no se afirma haber probado pinch ni giro con dos dedos en un navegador emulado/dispositivo físico: falta esa revisión manual. MapControls está configurado para esos gestos y las pruebas sintéticas comprueban la propiedad/cancelación de punteros, pero no sustituyen esa revisión. El criterio de aceptación correspondiente queda sin marcar.
- El giro se comprobó mediante Ctrl+flecha, que utiliza el mismo controlador; el adaptador configura también el botón derecho nativo. No hay medición en un móvil físico.
- El aviso de tamaño del bundle, la UI definitiva, el rendimiento en hardware móvil y la sustitución del harness por engine/sim quedan para las tareas correspondientes.
- No se han cambiado otros módulos ni contratos.

### Capturas
![Vista de día, 1280×720](img/002-dia.png)
![Noche, ruido y bocadillo en 844×390](img/002-nit-mobil.png)

## Revisión del supervisor

**Veredicto: ✅ Aprobada e integrada en `main`** (fusionada junto al motor de la tarea 003).

Comprobado por el supervisor sobre la fusión con `main`:
- `npm run build` correcto y **58 tests** correctos (grid, mapa, entrada, motor, config y eventos).
- `render/` no importa nada de `engine/`; `grid.ts` no importa Three.js ni DOM.
- Capturas: Lleida se reconoce (Segre curvo, Seu Vella en su turó, poble con calles rectas, Cappont vacío). Noche con farolas, halos y ventanas encendidas; capa de ruido con leyenda; bocadillo y alerta visibles. 60 fps en portátil.
- Mapa generado por script determinista (`scripts/generate-map.mjs`), sin datos de OSM.

Pendiente (no bloquea):
1. **Pinch y rotación con dos dedos sin probar** en un dispositivo real: Pau lo probará en el móvil con `npm run dev -- --host`.
2. Detalles visuales menores: la etiqueta "Espai de creixement" queda debajo de la barra de herramientas a 1280×720, y en 844×390 el texto de la plaza se solapa con el panel de la leyenda. Se corregirán en la tarea de UI (006).
3. El coste del puente (1500/casilla de agua) es informativo: el cobro real lo conectará el integrador al unir `grid.ts` con el motor.
