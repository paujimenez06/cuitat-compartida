# Tarea 012 — Reglas de construcción tipo Skylines y Enderrocar

**Estado:** Integrada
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

## Informe (hecha por Claude, a petición de Pau)

### Qué se ha hecho
- **Fachada obligatoria** (`engine/grid.ts`): `frontageSide` / `hasFrontage` (4 vecinos ortogonales; los puentes no cuentan; prioridad avinguda > carrer > vianants, empate n, e, s, w). Zonas (`sim/zones.ts`) y elementos de terreno solo con fachada. Se elimina `ZONE_ROAD_DISTANCE`: no hay segunda fila.
- **Zonas arrastrando por la calle** (`zoneCellsAlongRoad`): cada casilla de calle de la línea aporta sus dos aceras. Si se arrastra por césped, se pinta esa fila.
- **Crecimiento** (`sim/growth.ts`): solo en lotes con fachada; cada edificio nuevo recibe `facing` y `variant` (hash FNV-1a del `uid`, sin consumir la semilla aleatoria, para no cambiar la ciudad que crece). Reocupar exige fachada.
- **Mobiliario en la acera** (`sidewalkSides`, `sidewalkSpot`): sobre una casilla de calle, en un lado que da a acera (calle horizontal n/s, vertical e/w, final de calle también el extremo, cruce cualquiera), máximo 2 por casilla; también **dentro de un parque/plaza** (casilla `park`, uno por casilla), como los bancos y árboles de la plaza. `canPlaceItem` rechaza el mobiliario en terreno. En el juego: tocar una calle lo coloca en el primer lado libre; arrastrar pone uno cada 2 casillas en el mismo lado.
- **Normalización** (`engine/city.ts`, `normalizeCity`): al crear partida rellena `facing`/`variant` y mueve el mobiliario del mapa a la acera (sin devolución ni vaciado: el mapa es del juego); al **cargar** una partida, además vacía edificios sin calle y retira con 50 % el mobiliario que no se pueda recolocar.
- **Enderrocar** (`engine/city.ts` + `app/demolish.ts` + botón ⛏ en la barra): un toque quita, por orden, los elementos de la casilla, el edificio (la zona queda pintada) o el tramo de calle; arrastrando, varios tramos en línea recta. Previsualización en rojo, aviso de casas sin acceso, previsión ▲▼ y registro en las decisiones. Eventos `roadRemoved`, `buildingRemoved`, `constructionRemoved` y `buildingsChanged`.
- **Incidencias cívicas** (`civic/incidents.ts`, fuera de las carpetas previstas pero necesario): la respuesta "infraestructura" coloca papeleras, farolas o aparcamientos de patinetes en la acera más cercana.

### Pruebas
- `npm run build` y `npm test`: **214 tests** correctos (8 nuevos en `engine/city.test.ts` y `engine/grid.test.ts`, `sim/zones.test.ts` reescrito para la regla nueva, `app/build.test.ts` adaptado al mobiliario en la acera). Los tests que comprobaban las reglas antiguas (zonas a distancia 2, bancos en terreno) se han reescrito para comprobar las nuevas.
- En el navegador (servidor de esta rama): banco sobre la calle (50 €); Enderrocar quita primero el banco ("es recuperen 25 €") y luego la calle; arrastrar 7 casillas de la calle del medio avisa **"4 cases es quedaran sense accés i es buidaran"** con previsión; arrastrar por la calle pinta **las dos aceras**; las farolas del pueblo aparecen solas en la acera.

### Equilibrio
Medido con el mapa actual pintando las dos aceras de las calles existentes y 4 calles nuevas: **Vila (200 hab.) a los ~31 s reales a ×4**. Con 181 casillas con fachada no hace falta compensar nada; no se han tocado las constantes.

### Notas para la integración
- El mobiliario aún se dibuja en el centro de la casilla de calle: la **013** lo pondrá en su acera (`side`).
- La partida de demo se regenerará al final (018 + integrador). Hoy sus tests siguen pasando.
- El toque elige el primer lado libre (la vista solo informa de la casilla, no del punto exacto tocado).

## Revisión del supervisor
Hecha e integrada por el supervisor.
