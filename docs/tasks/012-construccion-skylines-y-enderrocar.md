# Tarea 012 — Reglas de construcción tipo Skylines y Enderrocar

**Estado:** Pendiente
**Carpeta de trabajo:** `~/hackeps/cuitat-012` (worktree ya creado, rama `task/012-construccion` ya activa: **no cambies de rama**).
**Carpetas permitidas:** `frontend/src/sim/`, `frontend/src/engine/` (incluido `grid.ts`), `frontend/src/app.ts`, `frontend/src/app/`, `frontend/src/ui/GameUI.ts`, `frontend/src/ui/game.css`, `frontend/src/ui/README.md`, y los tests de esos módulos.
**No toques:** `core/` (contratos ya preparados), `config/`, `render/`, `src/demo/`, `dev/`, backend. En paralelo trabajan la **013** (`render/`) y la **018** (`config/map.json`, `scripts/`, `src/demo/`).

Si un test de `src/demo` falla por tus reglas nuevas, **no lo arregles**: anótalo en el informe (el integrador regenerará la partida de demo al final).

## Objetivo
Que construir se parezca a Cities: Skylines y que el espacio público se comparta de verdad:
1. **Todo edificio toca una vía.**
2. **El mobiliario va en la acera**, no ocupa terreno.
3. **Se puede enderrocar.**

Contratos nuevos ya disponibles en `core/contracts.ts`: `Side`, `Building.facing`, `Building.variant`, `CatalogItem.placement` (`"land"` | `"sidewalk"`, ya rellenado en `catalog.json`) y `PlacedItem.side`. Eventos nuevos en `core/events.ts`: `roadRemoved` y `buildingRemoved`.

## A. Fachada obligatoria
- Una vía es cualquier `Road` (`carrer`, `avinguda`, `vianants`). **Los puentes no cuentan**: son casillas de agua.
- Una casilla es **edificable con fachada** si tiene una vía en uno de sus 4 vecinos ortogonales (las diagonales no cuentan).
- **Zonas:** solo se pueden pintar en casillas con fachada (antes se permitía distancia 2). `ZONE_ROAD_DISTANCE` deja de existir: ya no hay segunda fila.
- **Crecimiento:** solo crea edificios en zonas con fachada. Cada edificio nuevo recibe:
  - `facing`: el lado donde está la vía (si hay varias, la de mayor jerarquía: avinguda > carrer > vianants; si empatan, la primera en orden n, e, s, w);
  - `variant`: un entero estable salido del generador con semilla.
- **Elementos de terreno** (`placement: "land"`) y **parcs**: al menos una casilla de su huella toca una vía.
- **Al cargar** una partida: los edificios sin fachada se vacían (`residents = 0`, `occupancy = 0`). Rellena `facing` y `variant` en los edificios que no los tengan, incluidos los iniciales del mapa.

## B. Pintar zonas arrastrando por la calle
- Con una herramienta de zona, el jugador **arrastra por encima de una calle** (línea recta, como trazar calles). Se pintan **las casillas de las dos aceras** que tocan esas casillas de calle y son pintables.
- Se mantiene la previsualización con coste y la confirmación que ya existen (`app.ts`).
- "Treure zona" funciona igual: arrastrando por la calle.

## C. Mobiliario en la acera
- Los elementos con `placement: "sidewalk"` (banco, banco con respaldo, farola, papelera, árbol, parada de bus, aparcamiento de patinetes) **se colocan sobre una casilla de calle**, en uno de sus lados (`side`). Máximo **2 por casilla** (uno por lado). Los lados válidos son los que dan a una acera: en una calle horizontal, `n` y `s`; en una vertical, `e` y `w`; en un cruce, cualquiera.
- No ocupan terreno ni impiden construir. Sus efectos de capa se calculan desde la casilla de calle.
- **Tocar** una calle con una herramienta de acera: elige el lado más cercano al punto tocado. Si el lado está ocupado, el otro; si los dos lo están, aviso "Aquesta vorera ja és plena".
- **Arrastrar** por una calle: coloca uno cada 2 casillas en el lado elegido (por ejemplo, una fila de farolas o de árboles), con coste total y confirmación.
- `canPlaceItem` (o una función nueva en `grid.ts`) distingue los dos casos. Los tests de `grid.ts` cubren ambos.
- Los elementos de acera que ya existan en una partida guardada **sobre terreno** se mueven a la casilla de calle vecina más cercana con lado libre; si no hay, se retiran devolviendo el 50 %.

## D. Enderrocar
- Herramienta **"Enderrocar"** en la barra de utilidades (icono de pico o excavadora), con previsualización en rojo y confirmación.
- Enderroca: **elemento** (retorna 50 %), **edificio** (desaparece, la zona queda pintada y vacía), **calle** (retorna 50 %; arrastrando se pueden enderrocar varias casillas en línea recta).
- **Si enderrocar una calle deja edificios sin fachada**, la previsualización lo avisa ("3 cases es quedaran sense accés") y, al confirmar, **esos edificios se vacían**. Los elementos de acera de esa calle se retiran devolviendo el 50 %, y los de terreno que se quedan sin vía se mantienen pero dejan de dar efecto.
- No se pueden enderrocar el turó, el agua ni los landmarks.
- Cada demolición crea un `DecisionRecord` con la previsión ▲▼ (como el resto de construcciones) y emite `roadRemoved`, `buildingRemoved` o `constructionRemoved`.
- Las líneas de bus que pasen por una calle enderrocada se recalculan; si no hay camino, quedan fuera de servicio (ya existe ese comportamiento en `sim/bus.ts`).

## E. Equilibrio
Hay menos suelo por calle, así que la ciudad crecería más lenta. Compénsalo **solo con constantes de `sim/constants.ts`** (habitantes por edificio, densificación) para que, pintando zonas en las dos aceras de unas cuantas calles, se llegue a Vila (200 habitantes) en unos **3 minutos reales a ×4**. Pon la medida en el informe.

## Fuera de esta tarea
El dibujo de los edificios variados y del mobiliario en la acera (013), el mapa 96×72 y la regeneración de la partida de demo (018 + integrador), y la economía (tanda 2).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan (salvo `src/demo`, si fuera el caso, anotado en el informe).
- [ ] Tests de: fachada (ortogonal sí, diagonal no, puente no); zonas solo con fachada; pintar arrastrando por la calle pinta las dos aceras; el crecimiento asigna `facing` y `variant` deterministas; mobiliario de acera (lados válidos, máximo 2, "acera llena", fila cada 2 casillas, migración de partidas antiguas); enderrocar elemento, edificio y calle (devolución, edificios que se quedan sin acceso se vacían, mobiliario retirado, eventos emitidos).
- [ ] En el juego (`npm run dev`): no aparece ninguna casa sin calle; las papeleras y los bancos van sobre la calle; la herramienta Enderrocar funciona con aviso.
- [ ] Tiempo para llegar a Vila medido y anotado.

---

## Informe de Codex
*(Rellenar al terminar.)*

## Revisión del supervisor
*(Lo rellena Claude.)*
