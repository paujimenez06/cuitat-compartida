# G4 — Una interfaz bonita (solo CSS)

**Archivos que puedes tocar (solo estos):** `frontend/src/ui/game.css`, `frontend/src/ui/components.css`, `frontend/src/ui/assembly.css`, `frontend/src/ui/preview.css`, `frontend/src/civic/cards.css` y `frontend/index.html` (solo para añadir `<link>` de fuentes en `<head>`).
**No toques:** ningún `.ts`, ni nombres de clases (los genera el código), ni textos.

## Objetivo
La interfaz actual es funcional pero pobre. Queremos que parezca un juego de ciudad cuidado y cálido, con identidad de Lleida (piedra de la Seu Vella, verde de la ribera del Segre, cielo de ponent), legible en un móvil en horizontal.

## Qué hacer
1. **Sistema visual** en `game.css`, al principio, como variables CSS en `.game-shell`: paleta (fondo papel, texto, verde principal, acento terracota, rojo de error, colores R/C/T), radios, sombras, espacios y 2 tamaños de letra base. Usa las variables en todo el resto.
2. **Tipografía:** una fuente para títulos y otra para la interfaz (Google Fonts, por ejemplo *Fraunces* + *Inter*, o similar con buen soporte de `l·l`, `à`, `ç`), con `system-ui` de respaldo.
3. **Barra superior (`.game-hud`):** paneles tipo "píldora" con algo de transparencia y `backdrop-filter: blur`, cifras grandes y claras, separación entre grupos (diners · població · felicitat · demanda · rellotge · velocitat).
4. **Paleta de construcción (`.game-palette`, `.game-tabs`, `.game-catalog-item`):** tarjetas con icono grande, nombre y precio, estado seleccionado muy claro, bloqueadas en gris con candado visual (`::after`), scroll horizontal cómodo con el dedo.
5. **Panel lateral (`.game-sheet`) y tarjetas** de conflictos, incidencias, peticiones, asamblea y previsión ▲▼: jerarquía clara (título, texto, opciones), botón principal destacado, ▲ verde y ▼ roja/terracota.
6. **Microanimaciones** suaves: aparición de paneles y toasts (`transform` + `opacity`, 150–200 ms), hover/pressed en botones. Respeta `@media (prefers-reduced-motion: reduce)` (sin animaciones).
7. **Móvil horizontal:** revisa la regla `@media` existente de `game.css` para pantallas bajas (≤ 430 px de alto): nada debe tapar el centro del mapa, botones táctiles de ≥ 36 px.
8. **Accesibilidad:** contraste AA del texto, `:focus-visible` visible en todo lo interactivo.

## Cómo probar
```bash
cd frontend && npm install && npm run dev -- --port 5190 --bypass-lock
```
Abre `http://localhost:5190/?demo` (escritorio) y en las DevTools un móvil en horizontal (por ejemplo 844 × 390). Revisa: barra superior, cada pestaña del menú de construcción, *Capes*, *Indicadors*, *Conflictes*, la ficha de un edificio (toca uno), el panel de *Impostos* (toca el dinero), el botón *2 · Avançar fins a la nit* (abre el conflicto de la plaza) y una asamblea.
Antes del commit: `npm run build` sin errores.

## Entrega
Commits pequeños (`ui: design tokens and fonts`, `ui: restyle HUD`, …). Dos capturas (escritorio y móvil) en `docs/tasks/img/G4-escriptori.png` y `docs/tasks/img/G4-mobil.png`. Informe de 3–5 líneas abajo.

## Informe
- Afegides les fonts de Google *Fraunces* (títols) i *Inter* (interfície) a `frontend/index.html` i definit el sistema de variables CSS (`--paper`, `--green`, `--terracotta`, R/C/T, radis, ombres, espaiats) a `:root, .game-shell` dins `game.css`.
- Redissenyats el HUD superior en píndoles translúcides amb `backdrop-filter: blur`, la paleta inferior amb scroll tàctil i cadenat (`::after`) als ítems bloquejats, el panell lateral, les targetes cíviques (`cards.css`), l'assemblea (`assembly.css`), els indicadors ▲/▼ (`components.css`) i `preview.css`.
- Afegides microanimacions suaus (150–180 ms) amb suport de `@media (prefers-reduced-motion: reduce)`, focus visible (`:focus-visible`) i ajustos per a mòbil horitzontal (`max-height: 430px`) amb botons ≥ 36 px.
- Verificat a `http://localhost:5190/?demo` (escriptori 1280×800 i mòbil 844×390), `npm run build` i `npm test` (26 fitxers, 232 tests passats). Captures a `docs/tasks/img/G4-escriptori.png` i `docs/tasks/img/G4-mobil.png`.
