# Tarea 022 — Barra de estado de 44 px, menú ☰ y campana 🔔

**Estado:** Pendiente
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
- [ ] `npm run build` y `npm test` pasan.
- [ ] Tests (`happy-dom`): la barra no tiene demanda R/C/T; el número de 🔔 cuenta bien; ☰ abre el menú con sus 8 entradas; con ancho 844 la fecha sale abreviada.
- [ ] Altura medida de la barra: 44 px en 1280 × 720 y ≤ 40 px en 844 × 390.
- [ ] Capturas `docs/tasks/img/022-*.png` en 1280 × 720 y 844 × 390.

---

## Informe de Codex
_(Rellenar al terminar.)_

## Revisión del supervisor
_(Vacío.)_
