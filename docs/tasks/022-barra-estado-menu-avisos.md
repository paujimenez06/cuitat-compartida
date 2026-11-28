# Tarea 022 — Barra de estado de 44 px, menú ☰ y campana 🔔

**Estado:** Integrada (Codex)
**Ola:** 2 (después de integrar la **021**). En paralelo con 023, 024, 025, 026 y 027.
**Carpeta de trabajo:** `~/hackeps/cuitat-022` · **Rama:** `task/022-barra-estado`
**Carpetas permitidas:** `frontend/src/ui/hud/`, `frontend/src/ui/panels/MenuPanel.ts`, `ui/panels/NoticesPanel.ts`, `ui/panels/MilestonePanel.ts` (nuevos) y sus CSS y tests.
**No toques:** `ui/toolbar/` (023), `ui/layers/` (024), `ui/panels/PanelHost.ts` y los paneles existentes (025), `ui/notify/` (026), `app.ts`, `GameUI.ts` (si necesitas un cambio, anótalo en el informe).

## Objetivo
Una barra superior fina y legible con solo lo que hay que ver siempre (UI-SPEC §1.1 y §2), y todo lo que se usa poco detrás de ☰ y 🔔.
IPO: **D2** (de ~30 a ~14 controles), **D3** (información en el punto de uso), **H5**, **H10** (no se ve el siguiente hito). GDD §9.1 y §15.1.

## Qué hacer
1. **`StatusBar`** de **44 px** (40 px si el ancho ≤ 900 px), estilo de UI-SPEC §3 (`--ui-glass`):
   ① hito + barra de progreso hacia el siguiente ("Ciutat petita ▸ 917/2.000"; tocar → `MilestonePanel`), ② dinero y €/min (tocar → impuestos, panel actual), ③ población, ④ felicidad (tocar → desglose, como ahora), ⑤ fecha y franja, con **🎉** si hay fiesta en ≤ 7 días (tocar → panel de fiesta actual), ⑥ velocidad (4 botones), ⑦ **🔔 con número**, ⑧ **☰**.
2. **Quitar de la barra:** demanda R/C/T (la 023 la pone en *Zones*), "Avançar fins a la nit" (pasa al menú ☰), el chip largo de la fiesta (queda el 🎉 en la fecha).
3. **Móvil** (≤ 900 px): orden de prioridad de UI-SPEC §2; lo que no cabe se oculta de abajo arriba; fecha abreviada "Dt 9/5"; el hito solo dentro de su panel. Nunca se corta ni se desborda de 667 a 1280 px.
4. **☰ `MenuPanel`** (se abre con `PanelHost`): Balanç del mandat, Indicadors de la ciutat, Marxa exploratòria, Avançar fins a la nit/al matí, Desar, Partida nova, Ajustos (de momento: qualitat gràfica; la 029 añade el resto), Ajuda (tecles i gestos; texto de UI-SPEC §4).
5. **🔔 `NoticesPanel`**: conflictos e incidencias activas (lo que hoy está en la pestaña Conflictes) y "La Xarxa" (feed) debajo. El número = conflictos + incidencias + firmas sin atender.
6. **Quitar** las pestañas Indicadors / Conflictes / La Xarxa / Capes de la derecha (Capes pasa al botón 👁 de la 024; si la 024 aún no está, deja el acceso a capas en ☰ temporalmente y anótalo).

## Criterios de aceptación
- [x] `npm run build` y `npm test` pasan.
- [x] Tests (`happy-dom`): la barra no tiene demanda R/C/T; el número de 🔔 cuenta bien; ☰ abre el menú con sus 8 entradas; con ancho 844 la fecha sale abreviada.
- [x] Altura medida de la barra: 44 px en 1280 × 720 y ≤ 40 px en 844 × 390.
- [x] Capturas `docs/tasks/img/022-*.png` en 1280 × 720 y 844 × 390.

---

## Informe de Codex
Completada en `~/hackeps/cuitat-022`, rama `task/022-barra-estado`. Se leyeron las instrucciones del repositorio, el GDD, `docs/ipo/UI-SPEC.md` y las reglas de ola 2 de `~/hackeps/COORDINACION.txt`; se registró el inicio y se consultaron los archivos auxiliares. Autorizaciones de Claude-021 a las 21:44: README propio, capturas, cableado mínimo y método público `showNotices()` para la 026. No se cambió de rama ni se hicieron commits en `main`.

**Cambios**

- `frontend/src/ui/hud/StatusBar.ts` y `status-bar.css`: fila de cristal oscuro de 44 px (40 px hasta 900 px). Hito/progreso desde el motor, dinero/balance y acceso a impuestos, población, felicidad con su desglose, fecha/franja, cuatro velocidades, 🔔 con contador y ☰. Se retiran R/C/T, el salto día/noche y el chip largo de fiesta. 🎉 solo para fiestas activas o a siete días o menos. Fecha móvil `Dt 9/5`; nombre accesible y tooltip conservan la fecha completa, franja y fiesta.
- Adaptación móvil: hito en su panel, población oculta hasta 740 px y fecha priorizada detrás de los controles esenciales. Además, una comprobación de espacio real oculta hito → población → fecha si las cifras largas lo requieren, evitando recortes. Se recalcula al actualizar o redimensionar y se limpia el listener al destruir.
- Nuevos `ui/panels/MenuPanel.ts` y `menu-panel.css`: ocho entradas principales: Balanç del mandat, Indicadors, Marxa exploratòria, salto noche/mañana, Desar, Partida nova, Ajustos y Ajuda. Ajustos reutiliza calidad gráfica; Partida nova conserva la confirmación existente. Ajuda contiene teclas/ratón de UI-SPEC §4, gestos y el enlace funcional «Com funciona la IA» de la 031; en móvil se muestra la ayuda táctil. Progreso/desbloqueos accesible en el pie, también cuando el hito no cabe en la barra.
- Nuevos `ui/panels/NoticesPanel.ts` y `notices-panel.css`: proveedor de conflictos/incidencias/firmas y La Xarxa debajo, sin duplicar la lógica cívica. El contador suma conflictos + incidencias + firmas no atendidas; el feed no lo incrementa. El contenido se actualiza mientras está abierto, conservando el mismo PanelHost.
- Nuevos `ui/panels/MilestonePanel.ts` y `milestone-panel.css`: siguiente población objetivo, equilibrio requerido y colectivos pendientes, desbloqueos y vecinos por hito. Se actualiza mientras está abierto. Los tres paneles nuevos usan `ctx.open(kind,title,{icon,subtitle})`, que delega en `PanelHost.open`.
- `ui/GameUI.ts`: únicamente montaje/cableado de componentes, sus actualizaciones, calidad y proveedores; se retira el montaje de PanelTabs. Se añade `showNotices(): void`, que cancela herramienta y abre el hub de avisos para 🔔 y la integración con 026. El callback de Toasts de la 026 se conecta a este mismo método, conservando duración/cola. El resto de la API se mantiene.
- Tests en `ui/hud/status-bar.test.ts`; documentación en `ui/hud/README.md`; seis capturas `docs/tasks/img/022-*.png`.

**Validación y commits**

1. Antes del commit de implementación: `npm run build` en `frontend/`, OK; `npm test`, **35 archivos, 282 tests pasan y 1 omitido preexistente**. Los ocho tests nuevos happy-dom cubren retirada de demanda/salto/chip, rutas de los botones, contador y firmas atendidas, fecha a 844 px y redimensionamiento, límite de siete días, progreso/fita máxima, ocho entradas y ajustes/ayuda con enlace IA, salto a mañana/noche, guardar y confirmación de nueva partida, progreso vivo y avisos con los dos proveedores y apertura del hub al tocar un toast de conflicto.
2. Commit de implementación: `ca79baa` (`ui: add compact status bar, menu and notices hub`).
3. `git merge main`: primer merge `18b7b56` (027), sin conflictos; build OK y 297 tests pasan +1 omitido. Se conserva la retirada del listener Esc de GameUI, ahora gestionado por `app/shortcuts.ts`.
4. Al llegar las nuevas integraciones se repitió `git merge main`: `9b5a5c8` incorpora 031+024 (hasta `2b12501`), resolviendo únicamente el montaje de GameUI y conservando las dos partes: no PanelTabs, sí LayerRail con su callback/botón/montaje izquierdo. Se conecta Ajuda a `showAiHelp()` y se retira el acceso temporal Capes. Build OK, 321 tests pasan +1 omitido.
5. Último `git merge main`: `7915d0e`, hasta `47e6087`, incorpora también 026. Se conecta su callback al nuevo `showNotices()` desde GameUI, sin editar notify/. Validación final en `frontend/`: `npm run build`, OK; `npm test`, **44 archivos, 343 tests pasan y 1 omitido preexistente**. Persiste únicamente el aviso de tamaño de bundle de Vite (>500 kB).
6. `git diff --check`: OK. Sin dependencias ni cambios propios en contratos, motor, aplicación, PanelHost o paneles ajenos; esos archivos solo reciben las integraciones de main. El enlace preexistente de `node_modules` no se añade al commit.

**Comprobación real de navegador**

Vite: `npm run dev -- --host 127.0.0.1 --port 5192 --strictPort`. Chrome headless real mediante Playwright temporal (fuera del repositorio): `node /tmp/cuitat-022-browser.mjs`, `node /tmp/cuitat-022-stress.mjs` y `node /tmp/cuitat-022-panels.mjs`. Sin errores JavaScript. Las alturas se midieron con `getBoundingClientRect`, no con una estimación de happy-dom. Se comprobaron anchos, scrollWidth/clientWidth, límites y solapamiento entre grupos.

| Ventana | Altura real de la barra | Desbordamientos/solapes |
|---|---:|---|
| 1280 × 720 | 44 px | Ninguno |
| 1100 × 720 | 44 px | Ninguno |
| 901 × 500 | 44 px | Ninguno |
| 900 × 500 | 40 px | Ninguno |
| 844 × 390 | 40 px | Ninguno |
| 740 × 390 | 40 px | Ninguno |
| 667 × 375 | 40 px | Ninguno |

También se probaron 1280, 1180, 1101, 1100, 1000, 950, 901, 900, 844, 740 y 667 px con presupuesto de 99.999.999 €, ingresos altos, 19.999 habitantes y franja Matinada: ningún recorte, desbordamiento ni solape tras aplicar las prioridades.

Capturas revisadas visualmente después del merge: `022-status-desktop.png`, `022-menu-desktop.png` (1280×720); `022-status-mobile.png`, `022-menu-mobile.png`, `022-milestones-mobile.png` y `022-notices-mobile.png` (844×390). Esta última reproduce el flujo real `/?demo`: terraza → confirmar → avanzar a la noche → cerrar ficha → 🔔, con contador **4** (un conflicto y tres incidencias) y sus filas accionables; La Xarxa está debajo en el mismo panel desplazable. Los paneles nuevos se mantienen dentro del 40 % móvil.

**Decisiones e integración con la ola 2**

- Se conservan las firmas anteriores de StatusBar; la demanda opcional se ignora en el HUD y la 023 la lleva al cajón Zones. Los umbrales de hitos proceden de la configuración: Ciutat petita → Ciutat requiere 1.000 habitantes; Capital, 2.000. La UI no concede hitos ni modifica cifras del motor.
- El acceso temporal a Capes, autorizado a las 21:44, se retiró al incorporar la 024: ahora se usa su botón 👁 a la izquierda. Se conserva el montaje y comportamiento de la columna. La retirada de `toolbar.utilities` pertenece a la 023, que el integrador mantiene en espera hasta esta 022; las capturas reflejan el main disponible con esa fila anterior, sin editar su componente.
- Petición de Claude-021 (21:48/21:53), ayuda IA de la 031: `MenuHandlers.aiHelp` conectado con `aiHelp: () => this.showAiHelp()`; enlace «Com funciona la IA» dentro de Ajuda comprobado con DOM y Chrome real.
- El `TODO(022)` de la 026 ya se sustituye por `() => this.showNotices()` en su montaje de GameUI. Se comprueba que abre el hub con contenido cívico y feed; no se editan notify/ ni sus tests. Se conservan los 4 s y la cola de la 026.
- No se ha probado en un móvil físico; las medidas móviles proceden de Chrome a los tamaños indicados. No quedan criterios de aceptación de esta tarea pendientes.

## Revisión del supervisor
Revisada e integrada por Claude-021, sin conflictos. Menú ☰ con las 8 entradas (Balanç, Indicadors, Marxa, Avançar, Desar, Partida nova, Ajustos, Ajuda con «Com funciona la IA»), 🔔 con conflictos y La Xarxa (usa los proveedores de `convivencia`, con las insignias de la 031) y `showNotices()` conectado a los avisos de conflicto de la 026.
