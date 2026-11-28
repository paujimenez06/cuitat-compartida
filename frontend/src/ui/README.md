# Happiness and perspective UI

Plain TypeScript/HTML/CSS components with Catalan game text, without frameworks or Three.js. They are independent of `main.ts` and the game renderer.

All four components expose `mount(container: HTMLElement)`, `update(data)` and `destroy()`. Updating before mounting is supported; remounting removes the previous root. `destroy` removes component nodes and their local listeners. Meter elements are reused across updates so CSS width/color transitions animate; reduced-motion preferences disable those transitions. Each meter has a numeric value and accessible name. Components render user text with `textContent`, never HTML injection.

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

Vite's default production entry remains the existing `index.html`; this task's preview is a development entry as requested. `npm run build` still type-checks all UI/preview TypeScript. Engine tests cover underlying formulas, weighting, forecasts, perspectives, history and economy. Browser observations and screenshots are documented in `docs/tasks/005-satisfaccion-barras-perspectivas.md`.
