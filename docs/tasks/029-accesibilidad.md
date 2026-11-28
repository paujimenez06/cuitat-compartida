# Tarea 029 — Accesibilidad WCAG 2.2 AA

**Estado:** Integrada (hecha por Claude)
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

## Informe (hecha por Claude)

### Qué se ha hecho
- **Auditoría primero:** un script en el navegador recorre la interfaz (reposo, menú, previsión, conflicto, capas, avisos) en 1280 × 720 y 844 × 390 y busca controles sin nombre accesible, objetivos pequeños y texto con contraste insuficiente (fórmula WCAG, mezclando las capas semitransparentes sobre el mapa). Resultado inicial: **0 sin nombre**, 0 < 24 px en PC, **3 contrastes** < 4,5:1 y **toda la barra superior en móvil con 32 px de alto**.
- **Contraste:** `--ui-accent` #3c8f62 → **#2e7550** (blanco 5,6:1; antes 3,96:1); nuevos `--ui-better-text` #8cc4ee y `--ui-worse-text` #f2b071 para ▲▼ sobre cristal oscuro (≥ 8:1; antes el azul de relleno daba 3,98:1). Re-auditoría: **0 fallos** en los 4 estados y también en modo accesible.
- **Objetivos táctiles (≤ 900 px):** botones de paneles, cajón, barra de herramientas, columna de capas, ajustes y demo a **44 px**; la barra superior conserva sus 40 px y sus botones tienen 44 px de ancho y una zona táctil invisible de 44 px de alto (`::after`). Comprobado con `elementFromPoint`: todos 44 px. Sin desbordar a 844 ni a 667 px.
- **Foco:** anillo amarillo de 3 px con halo oscuro, visible sobre cristal y sobre papel; al cerrar un panel el foco vuelve al botón que lo abrió (`PanelHost`).
- **Ajustos → Accessibilitat** (`ui/settings/`): **Mida del text** 100/115/130 % (escala cada componente con `zoom` y mantiene el panel entre las barras y ≤ 40 % en móvil), **Alt contrast** (superficies opacas, texto blanco/negro puro, bordes de 2 px), **Reduir moviment** (sin animaciones ni transiciones, sin copia de salida, sin monedas ni celebración) y **Mode accessible (1 clic)** que activa los tres. Se guardan en `localStorage` (`cc-a11y`) y se aplican al arrancar. `reducedMotion()` une la preferencia del sistema y la de Ajustos (la usan `PanelHost`, `Celebration` y las monedas de `app.ts`).

### Tabla WCAG 2.2 AA

| Criterio | Cómo se cumple | Cómo se ha comprobado |
|---|---|---|
| 1.1.1 Contenido no textual | Botones de icono con `aria-label`; decoración (`aria-hidden`) | Test: ningún botón visible sin nombre en barra, herramientas, menú, ajustes, ayuda, capas, avisos y previsión |
| 1.3.1 Información y relaciones | Paneles `role=dialog` con nombre; grupos (`role=group`), interruptores (`role=switch`, `aria-checked`) | Revisión de código + tests DOM |
| 1.4.1 Uso del color | ▲▼, signos +/−, letras R/C/T, leyendas «Pitjor/Millor», icono ⚠ en avisos | Revisión de cada indicador de color |
| 1.4.3 Contraste mínimo | Tokens recalculados (≥ 4,5:1) | Test de tokens sobre el cristal (mapa claro y oscuro) + auditoría en navegador: 0 fallos |
| 1.4.4 Cambio de tamaño del texto | Mida del text 115/130 % | Navegador: a 130 % en 1280 × 720 la barra no se desborda y el panel queda entre las barras (`img/029-mode-accessible.jpg`) |
| 1.4.11 Contraste no textual | Bordes de 2 px y superficies opacas en alto contraste | Navegador |
| 2.1.1 Teclado | Todo con Tab; atajos de la 027; nada actúa escribiendo | Tests de la 027 + navegador |
| 2.3.3 / reduce motion | Sistema y Ajustos → sin animaciones | Test (`reducedMotion()`), CSS |
| 2.4.3 Orden del foco | El foco vuelve al botón que abrió el panel | Test |
| 2.4.7 / 2.4.11 Foco visible | Anillo de 3 px + halo | Navegador |
| 2.5.8 Tamaño del objetivo | ≥ 24 px en PC; 44 px en móvil (zona táctil) | Navegador 844 × 390 y 667 × 375 (`img/029-mobil-44px.jpg`) |
| 4.1.2 Nombre, función, valor | `aria-pressed`, `aria-checked`, `aria-expanded`, `aria-live` (avisos) | Tests DOM |

### Pruebas
- `npm run build` y `npm test`: **364 tests** (6 nuevos: contraste de los 4 tokens de texto sobre el cristal en mapa claro y oscuro, blanco sobre el acento, ningún botón sin nombre en 6 estados, «Mode accessible» aplica y persiste, datos guardados rotos, el foco vuelve al cerrar).
- **No se ha pasado Lighthouse/axe** (no están instalados y la herramienta del navegador no los ejecuta); la auditoría propia cubre contraste, nombres y tamaños. Pendiente: una pasada con un lector de pantalla real (VoiceOver/NVDA).
- Fuera de `ui/`: las animaciones de subida de nivel de `render/buildings.ts` siguen la preferencia del sistema, no la de Ajustos (anotado).

## Revisión del supervisor
Hecha e integrada por el supervisor.
