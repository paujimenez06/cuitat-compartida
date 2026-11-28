# Tarea 028 — Mapa y luz: huerta, cámara inicial, noche legible, tejados por zona

**Estado:** Integrada (Codex, con un ajuste del supervisor)
**Ola:** 1 (en paralelo con la **021**). Se integra **antes** de la 027 (comparten `ThreeView.ts`).
**Carpeta de trabajo:** `~/hackeps/cuitat-028` · **Rama:** `task/028-mapa-luz`
**Carpetas permitidas:** `frontend/src/render/terrain.ts`, `render/buildings.ts`, `render/ThreeView.ts` (**solo** luces, cielo y cámara inicial), `render/river.ts` si hace falta para el color de noche, y sus tests; `frontend/src/config/map.json` **solo** para añadir datos de cámara inicial (ver 3).
**No toques:** `ui/` (021), `render/input.ts` (027), `render/overlays.ts` (024), `engine/`, `sim/`.

## Objetivo
Que el mapa se vea como Lleida y se lea igual de día que de noche, justo cuando salta el conflicto clave.
IPO: **D9**, **H3** (de noche el mapa es casi negro). `JURAT.md` (identidad local: huerta). `FUTUR.md` §4 (nada de coordenadas fijas).

## Qué hacer
1. **Huerta procedural** fuera del núcleo: aplica la idea de `docs/maqueta/huerta-terrain.patch` (campos de colores con surcos, frutales, caminos de tierra), pero **sin** la función `urban()` con números fijos: el núcleo se deduce de los distritos de `MapData` (o de la distancia a calles/edificios) para que funcione con otro mapa. Determinista (mismo resultado en cada carga).
2. **Noche legible:** sube la luz ambiente mínima y aclara el suelo de noche para que calles y edificios se distingan; mantén ventanas encendidas, farolas y cielo nocturno. Objetivo medible: luminancia media del frame de noche ≥ 35 % de la de día (mídela con `renderer.readRenderTargetPixels` en un test o en `dev.html`, y anota el número).
3. **Cámara inicial cerca del pueblo** (la Seu Vella y el núcleo inicial en el centro, zoom medio). Lee la posición de los datos: `map.json` → `camera: { target: [x, y], zoom }` opcional; si falta, centro de los edificios existentes. **Sin coordenadas en el código.** (El campo opcional en `MapData` se pide en `docs/CONTRACT_REQUESTS.md`; mientras, léelo con un tipo local.)
4. **Tejados por zona** (en `buildings.ts`), para distinguir de un vistazo: residencial teja terracota/ocre; comercial tejados planos con el **toldo de color** muy visible; trabajo gris/metálico (dientes de sierra, azoteas grises). Respeta la variedad por `variant` y la paleta por barrio de la 013.

## Criterios de aceptación
- [x] `npm run build` y `npm test` pasan.
- [x] Test: la huerta es determinista y no pinta sobre calles, agua, parques ni casillas del núcleo.
- [x] Test: `cameraStart(map)` usa `map.camera` si existe y el centro de los edificios si no.
- [x] Test: el color de tejado depende de la zona (3 familias distintas).
- [x] Número de luminancia noche/día anotado (≥ 35 %).
- [x] Capturas `docs/tasks/img/028-*.png`: inicio de partida, huerta, noche con conflicto.

---

## Informe de Codex
Completada en `task/028-mapa-luz`, en el worktree indicado, sin cambiar de rama ni hacer commits en `main`. Se leyó `AGENTS.md`, `CLAUDE.md`, el GDD y `~/hackeps/COORDINACION.txt` antes de editar. Claude-021 autorizó a las 21:17 la documentación auxiliar, las capturas y el getter solicitado por la 033. Se incorporó `main` mediante fast-forward hasta `b61735a` (021 y 033), como pidió el integrador, antes de la validación final.

**Archivos y comportamiento**

- `frontend/src/render/terrain.ts`: huerta pintada en la textura existente, con cinco cultivos, surcos en dos direcciones, frutales y caminos de tierra. Parcelas completas de 5×4; hash entero determinista. El núcleo se deduce de los distritos que contienen edificios iniciales, sin nombres ni coordenadas de Lleida en la lógica. Se excluyen todos los terrenos no herbáceos, esos distritos, calles/edificios/elementos iniciales con un margen de una casilla y las huellas de monumentos. `orchardFields(map, ocupadas)` también reserva las calles, zonas y edificios actuales con ese margen; `repaintTerrainTexture` reutiliza canvas/textura y activa `needsUpdate`. `ThreeView` agrupa las actualizaciones al principio del render, una vez por frame y nunca en reposo, corrigiendo la huerta que quedaba visible dentro de las nuevas manzanas.
- `frontend/src/render/ThreeView.ts`: `cameraStart(map)` lee el campo opcional mediante un tipo local; como alternativa usa la media de los edificios o el centro del mapa vacío. `zoom` significa ampliación, con distancia media de referencia y límites existentes. Luz hemisférica mínima 1,75, luz direccional mínima 0,7, cielo azul nocturno y emisión tenue del suelo; se conservan ventanas, farolas y reflejos. Getter `renderInfo(): { calls, triangles }` para la 033, autorizado por el integrador.
- `frontend/src/config/map.json`: únicamente se añade `camera: { target: [14, 18], zoom: 1 }`, encuadrando el pueblo y la Seu Vella.
- `frontend/src/render/buildings.ts`: tres familias de tejado distintas por zona; residencial terracota/ocre, comercial plano claro con toldo más ancho en las tres densidades, trabajo gris metálico (incluidas sierra y azotea). Se mantienen paletas historic/modern y decisiones por variant; también los edificios vacíos atenuados.
- Tests: `terrain.test.ts`, `ThreeView.test.ts`, ampliación de `buildings.test.ts`; medición WebGL con un harness temporal fuera de `src/`.
- Documentación: `frontend/src/render/README.md`, sección propia al final de `docs/CONTRACT_REQUESTS.md` y este informe. Capturas: `img/028-inicio.png`, `img/028-huerta.png`, `img/028-noche-conflicto.png` (1280×720, revisadas visualmente).

**Validación**

- En `frontend/`, `npm run build`: OK (TypeScript y Vite). Permanece el aviso de Vite por bundle mayor de 500 kB; no hay error de compilación.
- En `frontend/`, `npm test`: OK, **33 archivos, 265 tests pasan y 1 omitido preexistente**, después de incorporar la 021 y la 033 desde main.
- `git diff --check`: OK.
- Tests unitarios: determinismo entre copias del mapa, cinco cultivos y ambas direcciones, exclusión de terrenos protegidos y núcleo habitado, mapa alternativo sin coordenadas conocidas, datos iniciales sobre tiles grass, bordes no múltiplos de la parcela, ocupación dinámica con margen y recuperación del terreno libre; cámara configurada, alternativa por edificios, mapa vacío/datos inválidos; familias de tejado disjuntas, variantes/paletas y presencia real en las nueve combinaciones zona/densidad.
- `npm run dev -- --host 127.0.0.1 --port 5188 --strictPort` y comprobación con Chrome/WebGL mediante Playwright temporal en `/tmp/cuitat-028-browser` (sin dependencias nuevas en el repositorio). Se ejecutó `node /tmp/cuitat-028-browser/measure.mjs`, que carga un HTML temporal mediante interceptación local de Playwright y comprueba `window.lightingResult.passed === true`; sale con error si falla. El HTML de medición se eliminó de `src/`, como pidió el supervisor a las 21:22; no se distribuye con el juego ni se abren carpetas adicionales sin autorización. También se comprueba que el pixel de una parcela desaparece al urbanizar, se mantiene la identidad del canvas/textura, se aplazan cambios hasta el frame, se agrupan en una subida y no se repinta en reposo. La primera comparación ampliada detectó 34,22 % en madrugada/demo y se corrigió aumentando la luz hemisférica mínima; la tabla recoge la implementación final.
- Flujo real de `/?demo`: «1 · Terrassa a la plaça» → «Confirmar» → «2 · Avançar fins a la nit» → conflicto **Soroll a la plaça de nit**, juego pausado y ciudad legible. Captura guardada sin inyectar conflictos ni alterar el estado del juego.

**Medición de luminancia**

Lectura con `renderer.readRenderTargetPixels` de un render target sRGB de 1280×720; decodificación sRGB a valores lineales y media `0,2126 R + 0,7152 G + 0,0722 B`. Cada pareja usa exactamente la misma escena y cámara; referencia `tarda` con luz de día completa. Se prueban el pueblo inicial y los edificios/calles/elementos del guardado real de demo sobre el mismo terreno base que utiliza `app.ts`. Se excluye el HTML de la UI de la medición.

| Escena | Calidad | Día | Nit | Nit/día | Matinada | Matinada/día |
|---|---|---:|---:|---:|---:|---:|
| Pueblo inicial | Alta | 0,541380 | 0,225537 | **41,66 %** | 0,220207 | **40,68 %** |
| Pueblo inicial | Baja | 0,544023 | 0,226053 | **41,55 %** | 0,220864 | **40,60 %** |
| Ciudad demo | Alta | 0,507504 | 0,192953 | **38,02 %** | 0,187847 | **37,01 %** |
| Ciudad demo | Baja | 0,516758 | 0,195126 | **37,76 %** | 0,190313 | **36,83 %** |

Mínimo de las ocho comparaciones: **36,83 % ≥ 35 %**.

**Decisiones y límites**

- Los distritos sin edificios iniciales se consideran suelo rural/futuro crecimiento; proteger todos los distritos eliminaría casi toda la huerta porque abarcan prácticamente todo el mapa. En mapas sin distritos se reservan los elementos iniciales y sus alrededores.
- Los frutales y caminos se pintan en la textura, sin geometría ni draw calls adicionales. La textura se actualiza al cambiar la ocupación; la misma parcela reaparece si se libera, sin asignar nuevas texturas. No cambia simulación ni reglas de colocación.
- Al regenerar `map.json` con los scripts hay que conservar/restaurar `camera` o hacer que el generador lo emita. El generador queda fuera del alcance y no se ha editado.
- Se pide `MapData.camera` al integrador y se utiliza el tipo local permitido. No se modifica `core/`, backend, `engine/`, `sim/`, `ui/`, input ni overlays. No fue necesario editar `river.ts`.
- La medición se ha realizado en Chrome de escritorio con WebGL/Metal; no se ha validado en un móvil físico. La comprobación WebGL es temporal y separada de Vitest, que corre en Node. Los métodos de actualización de ocupación solicitados y la retirada del HTML implementan la revisión del supervisor; no se extiende `paintItems` ni se crea la carpeta de tests propuesta sin autorización. No quedan criterios de la tarea pendientes.

## Revisión del supervisor
Revisada e integrada por Claude-021.
- **Primera revisión (cambios pedidos):** la huerta se pintaba una sola vez con el mapa inicial y quedaba debajo de las calles y manzanas nuevas (se veía en Pardinyes con `?demo`). Codex lo arregló: la textura se repinta cuando cambian calles, zonas o edificios, quitando los campos de las casillas ocupadas y su borde, reutilizando canvas y textura y como mucho una vez por frame. Comprobado en `?demo`: Pardinyes y las afueras salen sin campos dentro de las manzanas.
- **Ajuste del supervisor (rendimiento):** cada repintado cuesta ~10 ms de CPU en un M5 (máx. 25 ms) más subir una textura de 1536 × 1152 a la GPU, y se disparaba con cada `buildingsChanged` (subir de nivel, vaciarse, reocuparse), que no cambia qué casillas están ocupadas. Ahora `occupancyKey()` (en `terrain.ts`, con test) compara las casillas ocupadas y **solo se repinta si cambian**: en la práctica, cuando el jugador traza calles o pinta zonas.
- Resto correcto: noche legible (mínimo 36,8 % del brillo de día), cámara inicial desde `map.json` → `camera` (con respaldo al centro de los edificios), tejados por zona, `renderInfo()` para la 033, medición fuera de `src/`.
- `npm run build` y `npm test` (266) correctos.
- Pendiente (no bloquea): `MapData.camera` en `core/contracts.ts` (petición en `CONTRACT_REQUESTS.md`); los parques y elementos nuevos (`paintItems`) no quitan la huerta, pero se colocan junto a calles, que ya la quitan en su borde.
