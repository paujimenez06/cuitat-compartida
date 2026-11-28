# Tarea 028 — Mapa y luz: huerta, cámara inicial, noche legible, tejados por zona

**Estado:** Pendiente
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
- [ ] `npm run build` y `npm test` pasan.
- [ ] Test: la huerta es determinista y no pinta sobre calles, agua, parques ni casillas del núcleo.
- [ ] Test: `cameraStart(map)` usa `map.camera` si existe y el centro de los edificios si no.
- [ ] Test: el color de tejado depende de la zona (3 familias distintas).
- [ ] Número de luminancia noche/día anotado (≥ 35 %).
- [ ] Capturas `docs/tasks/img/028-*.png`: inicio de partida, huerta, noche con conflicto.

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
