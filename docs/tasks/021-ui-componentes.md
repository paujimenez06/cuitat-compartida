# Tarea 021 — Partir `GameUI` en componentes (sin cambio visual) + tests de DOM

**Estado:** Pendiente
**Ola:** 1 (**va primero**: 022–026 dependen de ella). En paralelo solo con la **028**.
**Carpeta de trabajo:** `~/hackeps/cuitat-021` · **Rama:** `task/021-ui-componentes`
**Carpetas permitidas:** `frontend/src/ui/` (todo), `frontend/package.json` y `package-lock.json` (solo para añadir `happy-dom`), `frontend/vitest.config.ts` (o la config de Vitest en `vite.config.ts`).
**No toques:** `frontend/src/app.ts` (la API pública de `GameUI` no cambia), `render/`, `engine/`, `sim/`, `core/`. En paralelo: la 028 trabaja en `render/`.

## Objetivo
Preparar el terreno para la interfaz nueva (`docs/ipo/UI-SPEC.md` §5) **sin que se note nada en pantalla**: hoy `ui/GameUI.ts` hace de todo y cualquier cambio choca con cualquier otro. Después de esta tarea, cada parte de la interfaz vive en su archivo y las tareas 022–026 pueden trabajar **a la vez sin tocar los mismos archivos**.
IPO: prepara **D1** (tres zonas fijas y un solo panel) y **H5** (demasiados controles). No resuelve ningún hallazgo por sí sola.

## Qué hacer
1. **Estructura** (nombres de UI-SPEC §5):
   - `ui/layout/Shell.ts`: crea las regiones `top`, `left`, `right`, `bottom`, `toasts` y `overlay` (los contenedores DOM donde se montan los componentes).
   - `ui/hud/StatusBar.ts`: todo lo que hoy está en `game-hud` (dinero, población, felicidad, demanda, reloj, fiesta, velocidad, avanzar).
   - `ui/toolbar/Toolbar.ts` (pestañas de categoría + fila de utilidades) y `ui/toolbar/AssetDrawer.ts` (la paleta de tarjetas).
   - `ui/layers/LayerRail.ts` + `ui/layers/Legend.ts`: lo de `showLayers()` y `setLegend()`.
   - `ui/panels/PanelHost.ts`: el `game-sheet` actual. API: `open(kind, title, fill)`, `close()`, `current(): string | null`, evento `onClose`. **Garantiza un solo panel abierto.**
   - `ui/panels/*.ts`: un archivo por panel actual (decisión, edificio, protagonista, impuestos, fiesta, bus, marxa, indicadores, conflictos, feed, reiniciar…).
   - `ui/notify/Toasts.ts`: el aviso actual (`notify`). API: `push(text, opts?: { priority?: "conflict" | "reward" | "info" })` — en esta tarea la prioridad se acepta y **se ignora** (la usa la 026).
   - `ui/missions/MissionCard.ts`: la tarjeta de misión.
   - `ui/styles/tokens.css` con los tokens de UI-SPEC §3 **declarados pero sin usar todavía**; y el CSS actual repartido en un CSS por componente **sin cambiar ningún valor**.
2. **`GameUI.ts` queda como compositor** (≤ 150 líneas): crea el `Shell`, monta los componentes y reenvía los métodos públicos.
3. **API pública de `GameUI` idéntica** a la de hoy (todos los métodos que usa `app.ts`: `update`, `notify`, `showDecision`, `showBuilding`, `setLegend`, `setMission`, `openCustomSheet`, `setPanelProvider`…). Añade solo:
   - `closeAll(): void` — cierra panel, cajón y columna de capas (lo usará la 027 con Esc);
   - `toggleLayers(): void` — abre/cierra la columna de capas (la 027 la usará con L);
   - `notify(text, opts?)` con el segundo parámetro opcional.
4. **Quita** el `window.addEventListener('keydown', …Escape…)` de `GameUI` **solo** después de exponer `closeAll()`; deja un comentario `// Esc lives in app/shortcuts.ts (task 027)`. Hasta que la 027 se integre, Esc no cerrará paneles: es aceptable (anótalo en el informe).

   > Si prefieres no perder Esc ni un día, deja el listener y anótalo: el integrador lo quita al integrar la 027.
5. **Tests de DOM:** añade `happy-dom` como `devDependency` (justificación: probar componentes sin navegador real; ligera, sin binarios). Configura Vitest para usarla **solo** en `src/ui/**/*.test.ts` (los demás tests siguen en Node).
   > En este worktree haz `npm install` de verdad (no enlaces `node_modules` de `main`, porque cambias dependencias).

## Criterios de aceptación
- [ ] `npm run build` y `npm test` pasan; ningún test existente cambia de resultado.
- [ ] `git diff main -- frontend/src/app.ts` está vacío.
- [ ] `GameUI.ts` ≤ 150 líneas; ningún archivo nuevo de `ui/` > 250 líneas.
- [ ] Tests nuevos (`happy-dom`), al menos: `PanelHost` abre uno y cierra el anterior; `Toasts.push` muestra el texto; `StatusBar.update` pinta dinero y población; `closeAll()` deja todo cerrado; `AssetDrawer` pinta una tarjeta por ítem disponible.
- [ ] **Sin cambio visual:** capturas antes/después a 1280 × 720 y 844 × 390 con `?demo` (paso "1 · Terrassa a la plaça" y una ficha de casa) en `docs/tasks/img/021-*.png`. Deben verse iguales.
- [ ] `ui/README.md` actualizado: un renglón por archivo y qué región ocupa.

---

## Informe de Codex
_(Rellenar al terminar: archivos creados/cambiados, comandos y resultado, decisiones y por qué, qué no se ha podido hacer.)_

## Revisión del supervisor
_(Vacío.)_
