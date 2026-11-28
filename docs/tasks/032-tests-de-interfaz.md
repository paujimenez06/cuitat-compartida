# Tarea 032 — Tests de interfaz en navegador (métricas de IPO)

**Estado:** Integrada (hecha por Claude)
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

## Informe (hecha por Claude)

### Qué se ha hecho
- `@playwright/test` como `devDependency` (happy-dom no calcula el layout). **Usa el Chrome instalado** (`channel: 'chrome'`): no hace falta descargar navegadores. Con `PW_CHANNEL=chromium` usa el Chromium de Playwright tras `npx playwright install chromium`.
- `frontend/playwright.config.ts`: arranca Vite en el puerto 5199 (`webServer`) y busca `e2e/**/*.e2e.ts` (así `npm test`, Vitest, no los ejecuta).
- `frontend/e2e/ipo-metrics.e2e.ts`: **8 tests** (las 7 métricas; la de la leyenda en PC y en móvil). Capturas en `e2e/__screenshots__/` (en `.gitignore`).
- Script `npm run test:e2e`; cómo ejecutarlo en `frontend/README.md`.
- **Cómo se cuentan los controles:** botones y `role=button` visibles de la interfaz fija (sin la tarjeta del tutorial, los avisos ni el panel del presentador). Un grupo de opciones equivalentes cuenta como una decisión (Hick): los 4 botones de velocidad (`role=group`) y las 7 categorías de la barra de herramientas.

### Resultado (main a8d2ef0, antes de los arreglos)

| Métrica | Medido | Objetivo | ¿Pasa? |
|---|---|---|---|
| Controles visibles en reposo (1280 × 720) | 20 botones · **11** contando los grupos una vez | ≤ 14 | ✅ |
| Un solo panel (☰ → 🔔 → previsión) | 1 | 1 | ✅ |
| Mapa visible en 844 × 390 con la previsión | **53,1 %** | ≥ 60 % | ❌ |
| Leyenda sin tapar, 1280 × 720 | sin solapes | sin solapes | ✅ |
| Leyenda sin tapar, 844 × 390 | **la tapa el aviso de bienvenida** | sin solapes | ❌ |
| Barra superior sin cortes de 667 a 1280 px (cada 50 px) | sin desbordes | sin desbordes | ✅ |
| Objetivos táctiles en 844 × 390 (zona táctil real) | todos ≥ 44 | ≥ 44 px | ✅ |
| Altura de la barra superior | 44 px PC · 40 px móvil | ≤ 44 · ≤ 40 | ✅ |

Los dos fallos son de la interfaz, no de los tests. Siguiendo la tarea, la 032 no los arregla: los arregla el integrador en un commit aparte (ver la revisión).

## Revisión del supervisor
Integrada. Los dos fallos que encontró se arreglaron en `main` en un commit aparte (`ui/styles/a11y.css`):
- **Mapa < 60 % en móvil:** con un panel abierto, en ≤ 900 px se ocultan la barra de herramientas, el cajón y la pista de la herramienta (el panel ya tiene Cancel·lar/Confirmar). La barra superior, la de herramientas y el panel sumaban un 41 % fijo: con las tres, el 60 % era imposible.
- **Aviso sobre la leyenda en móvil:** con leyenda visible, los avisos bajan por debajo de ella y se centran en la zona libre del mapa.

Resultado después de los arreglos: **8 de 8**. Controles en reposo 20 (11 contando los grupos); mapa con la previsión en 844 × 390 **60,1 %** (justo: cualquier cosa nueva fija en móvil lo romperá, y el test lo avisará); barra 44/40 px.
