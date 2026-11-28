# Game interface and happiness components

## Structure (task 021)

`GameUI.ts` only builds the screen regions and wires the parts; its public API is what `app.ts` uses.
Each part lives in its own folder so tasks 022–026 can work in parallel without touching the same files.

| File | Region | What it does |
|---|---|---|
| `GameUI.ts` | — | Composition root: creates the regions, mounts the components, forwards the public methods. Adds `closeAll()`, `toggleLayers()` and `notify(text, { priority })`. |
| `shared.ts` | — | Constants (categories, milestones, layer names, icons), `button`/`utilityButton`, `money`, public types (`UIActions`, `DecisionPreview`, `BuildingInfo`…). |
| `layout/Shell.ts` + `shell.css` | — | `.game-shell` root with the regions `top`, `left`, `overlay`, `bottom`, `right`, `toasts` (`display: contents`: layout-neutral). Base styles and palette variables. |
| `styles/tokens.css` | — | Tokens of the new UI (UI-SPEC §3). Declared, not used yet. |
| `styles/game-skin.css` | — | Game look on top of every component: solid status bar, build dock of square tiles, catalog of thumbnail cards with a category tab, dark bevelled windows, objectives card, notices, layers. Only looks; loaded before `a11y.css` so high contrast and text size still win. |
| `toolbar/icons.ts` | — | Line SVG icons for the build dock and the catalog tab (`toolIcon(id)`). |
| `hud/StatusBar.ts` | top | Money, population, happiness, R/C/T demand, date, festival chip, speed, skip. |
| `hud/PanelTabs.ts` | top | Indicadors / Conflictes / La Xarxa / Capes tabs (task 022 replaces them with ☰ and 🔔). |
| `toolbar/Toolbar.ts` | top + bottom | Category tabs, utility row, active-tool hint, undo and quality buttons. |
| `toolbar/AssetDrawer.ts` | bottom | Cards of the open category (items or policies). |
| `layers/Legend.ts` | left | Legend of the active layer. |
| `layers/LayerRail.ts` | (panel) | Layer and "Veure la ciutat com…" pickers; remembers the selection. Task 024 turns it into the left rail. |
| `missions/MissionCard.ts` | overlay | Tutorial mission card. |
| `panels/PanelHost.ts` | right | The one game window: `open(kind, title)` → `{ body, footer }`, `close()`, `current()`, `onClose(cleanup)`. Drag it by the title bar (each kind reopens where it was left; double-click resets), `–` folds it to the title bar. |
| `panels/context.ts` | — | `PanelContext`: what a panel needs from the UI. |
| `panels/*Panel.ts` | right | Decision (forecast), bus, building, protagonist, walk, festival, taxes, reset, city (indicators / conflicts / feed). |
| `ai/AiBadge.ts` + `ai/AiHelp.ts` + `ai.css` | — | Task 031: badge ✦ IA / ⚙ Text local, "Per què?" (`whyBox`), "Com funciona la IA" (`GameUI.showAiHelp()`; any link dispatches `cc:ai-help`). |
| `notify/Toasts.ts` | toasts | Notices; `priority` is accepted and ignored until task 026. |

**CSS order matters:** `GameUI.ts` imports `common` (components.css) and `layout/shell.css` first, so the cascade is the same as the old single `game.css`.

**Tests:** `components.test.ts` runs in `happy-dom` (`/** @vitest-environment happy-dom */` at the top of the file; the other tests stay in Node). Run `npm test`.

Plain TypeScript/HTML/CSS components with Catalan game text, without frameworks or Three.js. They are independent of `main.ts` and the game renderer.

All four components expose `mount(container: HTMLElement)`, `update(data)` and `destroy()`. Updating before mounting is supported; remounting removes the previous root. `destroy` removes component nodes and their local listeners. Meter elements are reused across updates so CSS width/color transitions animate; reduced-motion preferences disable those transitions. Each meter has a numeric value and accessible name. Components render user text with `textContent`, never HTML injection.


## Connected game (task 006)

`/` now starts the real game through `main.ts` → `app.ts` → `startGame()`.
The original renderer harness remains available at `/dev.html`, with its original
bootstrap copied to `dev-main.ts`; `dev/harness.ts` is unchanged. `/ui-preview.html`
still opens the independent component preview described below.

- `GameUI.ts`: composition root of the game interface (see "Structure (task 021)" below).
  It receives public `GameState`, economy and need data from the app. It does not
  import the renderer or simulation. Shared selections use `EventBus`.
- CSS: styles scoped to `.game-shell`, one file per component (task 021), including a 42 px HUD and scrollable
  catalogs and panels. At 844 × 390, panels are 30% wide and at most 54% high;
  their contents scroll while confirmation buttons remain visible. Opening a panel
  hides the catalog and closes the previous panel, including the happiness breakdown.
- `HappinessBar.setExpanded(open)`: lets the host close its breakdown when another
  panel opens without losing meter nodes or their animation. Existing standalone
  previews keep their original component styles and behavior.

### Play and controls

Select a catalog category and an unlocked item. Tap a free cell beside a road to
see placement validity, cost, radius and the real `forecastBuild` result. Confirm
with **Confirmar** or a second tap on the same cell. For streets, select **Carrer**,
drag a straight line, release to review its full price, then confirm. The app
rechecks terrain, footprint, unlock and funds immediately before purchasing.
**Cancel·lar**, **Moure** and Escape cancel the tool; a second finger cancels a
pending construction and leaves the native camera gesture available.

Bridge cells are charged at the catalog bridge rate, only after the bridge unlock.
The **Pont** catalog item explains that crossing is drawn with the street tool.
Zoning and bike-lane simulation are reserved for later integration; their supported
placeholder message is **Disponible aviat**. The three zone entries remain visible.
`#demand-bars` reserves the HUD mount point for the integrator's `DemandBars`.

Speed controls use the real engine; the highlighted speed includes pause. The skip
button changes between night and morning. Manual saving and daily autosaving use
localStorage; loading failures recover the initial game. **Partida nova** asks for
confirmation inside the page before replacing the save. Quality toggles the real
view between high and low.

**Indicadors**, **Conflictes**, **La Xarxa** and **Capes** share the single side panel.
Conflicts and feed currently show explicit empty states for task 008. The six
layers and group/protagonist perspectives use the engine's real heatmaps and a
legend. Protagonist markers open the existing card with computed needs; tapping a
building shows zone, density, residents, jobs and satisfaction. Policy activation
shows its forecast and per-minute cost before confirmation; switches reflect the
active state and respect milestone locks. Policies currently apply to the city.

### Verify

From `frontend/`, with dependencies installed:

```sh
npm run dev -- --host 127.0.0.1 --port 5176
npm run build
npm test
```

Open `/` for the game, `/dev.html` for the renderer harness. Test streets,
placement/confirmation/cancellation, save/reload, pause/speeds, day/night, layers,
perspectives and the single-panel behavior at **844 × 390** and desktop size.
`src/app/build.test.ts` covers occupancy, bridge locks and exact bridge purchasing,
including repeated cells and insufficient funds. Browser observations, geometry
measurements and both screenshots are recorded in task 006's report.

## Files and data

- `HappinessBar.ts`: `HappinessBar`, updated with `{ happiness: HappinessSnapshot, gameSeconds: number }`. Its button expands the eight-group breakdown with Catalan labels and ▲/▼/— trends versus the sample nearest to ten game seconds earlier. Feed absolute game time, e.g. `(time.day + time.dayProgress) * balance.time.daySeconds`; real time is not suitable. History stays bounded and resets if game time moves backwards. Escape closes the breakdown and restores button focus. An optional constructor callback `(open: boolean) => void` lets the host close other panels.
- `IndicatorsPanel.ts`: updated directly with `CityIndicators`. Renders all nine metrics, with inverted colors for Soroll and Cost (higher is worse).
- `ForecastBadge.ts`: updated with `{ byGroup, byProtagonist, protagonistNames?, valid? }`. Accepts the forecast result shape without importing engine code. Lists changes with absolute magnitude strictly greater than one, sorted by magnitude across groups and protagonists; includes numeric deltas and direction arrows. Invalid actions display a short explanation.
- `ProtagonistCard.ts`: updated with `{ protagonist: Protagonist, needs: NeedWeights, modifierSources?: Record<string, string> }`. Shows name, age, satisfaction, the six need values, the latest three memories in reverse chronological order, their modifiers and the AI modifier. `modifierSources` can map memory `causeId` to a friendly Catalan source; assembly IDs default to “per l’assemblea”, otherwise “pel record” alongside the memory text. The combined ±15 cap is explained.
- `common.ts`: DOM helpers, meter rendering, reconciliation for transitions and the component lifecycle base class.
- `labels.ts`: Catalan group, need and indicator labels.
- `components.css`: scoped component styling, short-landscape spacing, scrollable breakdown and reduced-motion behavior. No page-wide styles.
- `index.ts`: public component and prop exports.
- `preview.ts` / `preview.css`: independent demonstration with all four components mounted, updated every 2 real seconds with illustrative data. A single side panel switches between indicators and Montse; expanding happiness temporarily hides it. At 844 × 390 the map area occupies 67% of the viewport and both side-panel variants fit without scrolling. The CSS map is decorative, not the game renderer.

## Preview and verification

From `frontend/` with the existing dependencies installed:

```sh
npm run dev -- --host 127.0.0.1
```

Open `/ui-preview.html`. At **844 × 390**, check the nine indicators, select **La Montse** for needs and memories, open **Felicitat** for eight group bars and changing ▲▼ trends, and close with Escape. Only one detail panel is visible at a time. Numbers change every 2 seconds. Widen the viewport to inspect desktop spacing; narrow portrait widths stack the preview sections.

```sh
npm run build
npm test
```

Vite's production entry is `index.html` and starts the connected game; the standalone component preview remains a development entry. `npm run build` still type-checks all UI/preview TypeScript. Engine tests cover underlying formulas, weighting, forecasts, perspectives, history and economy. Browser observations and screenshots are documented in `docs/tasks/005-satisfaccion-barras-perspectivas.md`.
