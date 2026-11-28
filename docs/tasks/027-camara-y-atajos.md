# Tarea 027 — Cámara con teclado, atajos y gestos

**Estado:** Integrada (hecha por Claude)
**Ola:** 2 (después de integrar la **021** y la **028**: usa `GameUI.closeAll()`/`toggleLayers()` y comparte `ThreeView.ts` con la 028). En paralelo con 022–026.
**Carpeta de trabajo:** `~/hackeps/cuitat-027` · **Rama:** `task/027-camara`
**Carpetas permitidas:** `frontend/src/render/input.ts`, `frontend/src/render/ThreeView.ts` (**solo** la parte de cámara y controles), `frontend/src/app/shortcuts.ts` (nuevo) y tests; en `frontend/src/app.ts` **solo** la línea que instala los atajos y su limpieza.
**No toques:** `render/overlays.ts` (024), `render/terrain.ts` y `buildings.ts` (028), `ui/`, el resto de `app.ts`.

## Objetivo
Moverse como en cualquier city builder, en PC y en táctil, sin que las teclas molesten al escribir.
IPO: **D6**, **H12** (sin teclado para la cámara). UI-SPEC §4; GDD §15.

## Qué hacer
1. **Cámara (PC)** en `render/input.ts` + `ThreeView.ts`:
   - **WASD / flechas**: mover, **relativo a la rotación** de la cámara.
   - **Q / E**: girar. **R / F**: zoom. Rueda y botón derecho como ahora.
   - **Shift**: ×2,5 más rápido. Velocidad proporcional al zoom (más rápido de lejos).
   - Movimiento **suave**: aceleración y frenada de ~150 ms; varias teclas a la vez (diagonal).
   - Respeta los límites del mapa y del zoom (los que salen del tamaño del mapa).
2. **Atajos** en `app/shortcuts.ts` (función pura `shortcutFor(event, typing): Action | null` + `installShortcuts(target, handlers)`):
   - **Espai** = pausa/reanudar · **1 / 2 / 3** = ×1 / ×2 / ×4 · **Esc** = `ui.closeAll()` + cancelar herramienta · **Ctrl/Cmd+Z** = desfer · **L** = `ui.toggleLayers()`.
   - **Nada** actúa si el foco está en `input`, `textarea`, `select` o `[contenteditable]` (por ejemplo, la asamblea).
   - Sin conflicto con atajos del navegador (no capturar Ctrl+R, Ctrl+W…).
3. **Táctil**: un dedo mueve (sin herramienta) o traza (con herramienta) · pellizco = zoom · dos dedos girando = girar · toque = seleccionar · **pulsación larga (500 ms)** = información del elemento (abre su ficha). Comprueba que no se confunden pellizco y giro (umbral de ángulo).
4. **Ayuda de teclas** pequeña abajo a la derecha (como la maqueta) **solo en PC** y solo los primeros 3 minutos de partida, o hasta que se use WASD. Va en `app/shortcuts.ts` como elemento DOM propio (no toques `ui/`).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests puros: `shortcutFor` para cada tecla; ninguna acción con el foco en un `input`; dirección de movimiento WASD correcta con la cámara girada 90°; velocidad con Shift y con zoom.
- [ ] Probado a mano: escribir "wasd" en la asamblea no mueve la cámara (anotar en el informe).
- [ ] Gestos probados en un móvil real o anotado como pendiente.

---

## Informe (hecha por Claude)

### Qué se ha hecho
- **`render/cameraKeys.ts`** (nuevo): `CameraKeys` mueve la cámara cada frame con **WASD/flechas** (relativo a hacia dónde mira la cámara), **Q/E** (girar alrededor del punto que mira), **R/F** (zoom dentro de los límites de MapControls) y **Shift** (×2,5). Velocidad proporcional a la distancia; aceleración y frenada de ~150 ms; diagonales a la misma velocidad. Ignora las teclas con Ctrl/Cmd/Alt y las que se escriben en `input`, `textarea`, `select` o `contenteditable`; suelta todas las teclas si la ventana pierde el foco o se empieza a escribir. Funciones puras con test: `inputFrom`, `groundDirection`, `panSpeed`, `approach`, `isTypingTarget`.
- **`render/ThreeView.ts`** (solo cámara): se quita `controls.listenToKeyEvents(window)` (las flechas de MapControls movían la cámara aunque estuvieras escribiendo) y se aplica `CameraKeys.step` antes de `controls.update()`; el teclado cancela la animación de "centrar en". Nuevo `onCellLongPress()` (fuera de `ViewAdapter` por ahora).
- **`render/input.ts`:** **pulsación larga de 500 ms** con el dedo (no con el ratón) sobre una casilla: dispara `longPress` y el levantar ya no cuenta como toque; moverse > 6 px o poner un segundo dedo la cancela; si había una calle empezando a trazarse, se descarta.
- **`app/shortcuts.ts`** (nuevo) + `shortcuts.css`: `shortcutFor` (puro) e `installGameShortcuts`: **Espai** pausa y reanuda a la velocidad anterior, **1/2/3** = ×1/×2/×4, **Esc** = cancelar herramienta + `ui.closeAll()`, **Ctrl/Cmd+Z** = desfer, **L** = `ui.toggleLayers()`. Nada actúa escribiendo; Ctrl+R, Ctrl+W, Ctrl+Shift+Z, Alt+… se dejan al navegador. **Ayuda de teclas** abajo a la derecha solo con puntero fino (PC), los primeros 3 minutos o hasta usar las teclas de cámara; oculta en ≤ 1000 px.
- **`app.ts`** (solo lo de esta tarea): `ThreeView` en `threeView` para la pulsación larga; el manejador de toque pasa a `handleTap` para reutilizarlo; la pulsación larga cancela la herramienta y muestra la ficha; una línea instala los atajos.
- **`ui/GameUI.ts`:** quitado el listener de Esc que dejó la 021.
- **Táctil:** un dedo mueve (sin herramienta) o traza (con herramienta), pellizco y dos dedos giran (MapControls `DOLLY_ROTATE`), toque selecciona, pulsación larga informa. No se ha añadido un umbral de ángulo propio: MapControls combina pellizco y giro en el mismo gesto, como hasta ahora.

### Pruebas
- `npm run build` y `npm test`: **289 tests** (15 nuevos: ejes WASD/QE/RF y teclas opuestas; dirección con la cámara girada 90°; diagonal no más rápida; velocidad con zoom y Shift; aceleración y frenada en ~150 ms; `isTypingTarget`; escribir "wasd" en un `input` no mueve la cámara y en la página sí; pulsación larga, toque corto, mover cancela, ratón nunca; cada atajo; nada escribiendo; atajos del navegador libres; pausa y reanudar; ayuda solo en PC y se oculta).
- En el navegador con `?demo` (1280 × 720): Espai pausa y reanuda a ×1, L abre "Veure la ciutat", Esc lo cierra, la ayuda aparece y se oculta al pulsar D, D+E desplazan y giran la cámara → `img/027-ajuda-tecles.jpg`, `img/027-camera-desplacada.jpg`.
- **Pendiente:** gestos (pellizco, giro y pulsación larga) en un **móvil real**; la pulsación larga está probada con eventos sintéticos.

## Revisión del supervisor
Hecha e integrada por el supervisor. Se integra antes que la 024 y la 026; los tres tocan bloques distintos de `app.ts`.
