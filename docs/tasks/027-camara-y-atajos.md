# Tarea 027 — Cámara con teclado, atajos y gestos

**Estado:** Pendiente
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

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
