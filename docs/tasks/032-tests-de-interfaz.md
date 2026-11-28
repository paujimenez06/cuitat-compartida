# Tarea 032 — Tests de interfaz en navegador (métricas de IPO)

**Estado:** Pendiente
**Ola:** 4–5. Se puede **escribir** en paralelo con 029 y 033 (solo crea archivos nuevos), pero se **integra la última**: sus tests fallarán hasta que estén 022–029.
**Carpeta de trabajo:** `~/hackeps/cuitat-032` · **Rama:** `task/032-tests-ui`
**Carpetas permitidas:** `frontend/e2e/` (nueva), `frontend/playwright.config.ts`, `frontend/package.json` y `package-lock.json` (añadir `@playwright/test` y el script `test:e2e`), `frontend/README.md` (cómo ejecutarlos).
**No toques:** nada de `src/`. Si un test falla por un fallo de la interfaz, **no lo arregles**: anótalo en el informe con la captura.

## Objetivo
Comprobar automáticamente las métricas de `docs/ipo/IPO.md` §5 para que no se vuelvan a romper.
IPO: **D1**, **D2**, **D7**, **H4**, **H5**. GDD §15.1.

## Qué hacer
Playwright (`devDependency`, justificación: `happy-dom` no calcula el layout; hace falta un navegador real para medir tamaños). Arranca Vite con `webServer` en la config y usa `?demo`.
Tests, en **844 × 390**, **1280 × 720** y los anchos **667, 900 y 1280** donde se indique:
1. **≤ 14 controles visibles** en reposo (1280 × 720): botones y elementos con `role="button"` visibles y no dentro de un panel cerrado.
2. **Un solo panel:** abrir ficha de casa y luego conflicto → un único panel visible.
3. **Mapa ≥ 60 %** en 844 × 390 con la previsión abierta: área del canvas no tapada por la interfaz ≥ 60 % de la ventana (resta los rectángulos de barra superior, barra de herramientas, panel y avisos).
4. **Leyenda no tapada:** con la Terrassa elegida, el rectángulo de la leyenda no se solapa con ningún otro elemento visible.
5. **La barra de estado no se corta** de 667 a 1280 px (cada 50 px): `scrollWidth <= clientWidth` y ningún hijo visible fuera de la barra.
6. **Objetivos táctiles ≥ 44 px** en 844 × 390 (botones visibles).
7. **Barra superior ≤ 44 px** en 1280 × 720 y ≤ 40 px en 844 × 390.
Guarda una captura por test en `frontend/e2e/__screenshots__/` (en `.gitignore`).

## Criterios de aceptación
- [ ] `npm run test:e2e` funciona en local (instrucciones en `frontend/README.md`, incluido `npx playwright install chromium`).
- [ ] `npm run build` y `npm test` (unitarios) siguen pasando y **no** ejecutan los e2e.
- [ ] Informe con la tabla métrica → valor medido → objetivo → pasa/no pasa, con el estado de `main` el día que se hizo.

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
