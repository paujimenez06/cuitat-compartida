# Tarea 029 — Accesibilidad WCAG 2.2 AA

**Estado:** Pendiente
**Ola:** 4 (después de integrar 022–026, 030 y 031: es una pasada sobre **toda** la interfaz). En paralelo solo con la **033**.
**Carpeta de trabajo:** `~/hackeps/cuitat-029` · **Rama:** `task/029-accesibilitat`
**Carpetas permitidas:** `frontend/src/ui/` (todo: CSS, atributos ARIA, foco), `frontend/src/ui/panels/SettingsPanel.ts` (nuevo), `frontend/index.html` y `frontend/src/style.css`; tests.
**No toques:** `app.ts` (la 033 lo cambia en paralelo; si necesitas guardar ajustes, hazlo dentro de `ui/` con `localStorage` y la clave `cc-a11y`), `render/`, `engine/`, `sim/`.

## Objetivo
Que la Paeria lo pueda publicar cumpliendo la normativa (RD 1112/2018, EN 301 549) y que lo pueda jugar cualquiera.
IPO: **D7**, **H11** (rojo-verde; la 024 ya cambió el mapa: aquí se revisa el resto). `JURAT.md` **E2**. Marco: WCAG 2.2 AA (IPO §1).

## Qué hacer
1. **Contraste ≥ 4,5:1** en todo el texto (3:1 en texto grande ≥ 18,66 px negrita e iconos). Ajusta `--ui-muted` si no llega.
2. **Objetivos táctiles ≥ 44 × 44 px** en móvil (≤ 900 px) y ≥ 24 × 24 px en PC (WCAG 2.5.8).
3. **Nada depende solo del color:** ▲▼, iconos o texto junto a cada color (felicidad, demanda, previsión, capas, ingresos +/−).
4. **`prefers-reduced-motion`:** sin animaciones de paneles, avisos ni ▲▼ flotantes (fundido o nada).
5. **Ajustos → Accessibilitat** (`SettingsPanel`, entrada del menú ☰ de la 022):
   - **Mida del text:** 100 / 115 / 130 % (variable CSS raíz; la interfaz no se rompe a 130 % en 1280 × 720);
   - **Alt contrast:** fondos opacos, bordes de 2 px, texto blanco puro;
   - **Reduir moviment** (fuerza lo del punto 4 aunque el sistema no lo pida);
   - **Mode accessible (1 clic)**: activa los tres a la vez (para la demo, `JURAT.md` §4).
   Se guardan en `localStorage`.
6. **Teclado y lectores de pantalla:** todos los controles alcanzables con Tab en orden lógico, foco visible (anillo de 2 px), Esc cierra el panel y devuelve el foco al botón que lo abrió; cada botón con solo icono tiene `aria-label` en catalán; los paneles tienen `role="dialog"` o `region` con nombre.

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan.
- [ ] Test que recorre los tokens de color de `tokens.css` y comprueba contraste ≥ 4,5:1 de texto sobre `--ui-glass` (fórmula de luminancia relativa de WCAG).
- [ ] Test (`happy-dom`): ningún `button` sin nombre accesible (texto o `aria-label`).
- [ ] Test: "Mode accessible" aplica las 3 clases/variables y persiste tras recargar (simulado).
- [ ] Informe con una tabla: criterio WCAG → cómo se cumple → cómo se ha comprobado (incluye una pasada con Lighthouse o axe DevTools si es posible, y su puntuación).

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
