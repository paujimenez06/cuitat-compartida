# Pure game engine

This module owns game state, game time, money, spatial layers, satisfaction, perspectives and persistence.
It uses grid coordinates and shared contracts, with no rendering or browser globals.

## Files

- `state.ts`: `createGame(map, config?)`, `EngineConfig` and `defaultConfig`. Copies the initial roads, buildings, items and Poble protagonists; initializes money and a deterministic seed (default `1`). This is the bare serialized state; the `Engine` constructor immediately replaces bootstrap happiness/indicators with computed values. `EngineConfig.colectivos` optionally overrides the default group profiles.
- `time.ts`: `advance(state, realSeconds, balance?)`, `setSpeed`, `pause(state, reason)`, `resume`, and `skipToPeriod`. Results contain actual elapsed `gameSeconds` and all period changes with independent time snapshots. `advanceGameSeconds` also accepts hooks for boundary-aware integration.
- `economy.ts`: `getEconomy(state, config?, options?)` returns income, maintenance and net per game second. Financial actions return the purchased object/roads or `null`; removals/deactivation return booleans. Successful actions append a Catalan `DecisionRecord`; failed actions leave state untouched.
- `layers.ts`: `computeLayers(map, state, period, config?, options?)` returns a `LayerGrid` with dimensions and six `Float32Array` fields, indexed as `y * width + x`. `sampleLayers(grid, cells)` averages valid cells, returning zeroes for an empty sample.
- `save.ts`: versioned JSON serialization plus `saveGame(storage, state)` / `loadGame(storage)`. Storage is injected via the minimal `SaveStorage` interface. Missing, unsupported or malformed saves load as `null`; direct `deserialize` throws. Storage read/write failures propagate.
- `index.ts`: `Engine` facade, action events, per-boundary economy integration, clock controls and persistence. Re-exports the pure functions and types.
- `engine.test.ts`: synthetic 12 × 8 map tests, integration/event tests and a 64 × 48 layer performance test.
- `population.ts`: `populationByGroup(state)` returns weighted `{ cell, people }` sites. `RESIDENT_SHARES` is the provisional group distribution; occupied commercial jobs contribute additional merchants at the shop.
- `satisfaction.ts`: `computeTargets(map, state, period?, config?)` returns group/protagonist targets, protagonist needs, residential building targets, population and group counts. `needsFromLayers`, `weightedSatisfaction`, `protagonistModifier` and `smooth` expose the shared calculations. Row-prefix disk sampling and per-evaluation caches are also shared by perspectives.
- `happiness.ts`: person-weighted `computeHappiness`, the nine `computeIndicators`, `applyHappiness` and one-snapshot-per-day `recordHappinessDay`.
- `forecast.ts`: `forecastBuild(map, state, action, config?)` applies an action to a deep copy and returns target differences; failed financial/catalog actions return `valid: false` and zero differences.
- `perspective.ts`: `perspectiveHeatmap(map, state, perspective, period?, config?)` evaluates a hypothetical home at each cell using exactly the satisfaction formula. Unknown perspective IDs throw.
- `satisfaction.test.ts`: population, formula, AI cap, indicators, income/history integration, opposite forecast signs, perspective agreement and performance checks.

`grid.ts` belongs to task 002 and is intentionally independent of these files.

## Integration

```ts
import { Engine } from './engine';
import { EventBus } from './core/events';

const bus = new EventBus();
const engine = new Engine(map, undefined, bus);
engine.advance(elapsedRealSeconds);
engine.buyItem('streetlight', { x: 4, y: 5 });
engine.pause('decision:preview');
engine.resume('decision:preview');
engine.saveGame(storage);
```

The facade emits `timeTick`, `periodChanged`, `speedChanged`, construction/road/policy events and save/load events. It consumes `skipToPeriod`, `conflictOpened` / `conflictResolved`, and `assemblyOpened` / `assemblyClosed`. Call `dispose()` when replacing an engine to release its subscriptions. Decision sheets should call `pause` / `resume` with their own stable reason. Multiple reasons can overlap; only releasing the last one restores the requested speed. Changing speed while automatically paused updates the speed to restore.

The pure clock only changes time. The facade also credits money, splitting large advances and skips at each period/day boundary so scheduled policies use the correct rates. A speed change or modal opened by a period listener stops the remaining advance at that boundary. Skipping is immediate, preserves speed, works during manual pause and is blocked during automatic pause. Requesting the current period goes to its next occurrence. Construction remains available in pause.

## Satisfaction and happiness

`Engine.targets` exposes unsmoothed targets and need values for profiles. Construction/removal, roads, policies and period boundaries refresh the targets. The facade also refreshes on `buildingsChanged`, `reactionsReceived`, `conflictResolved` and `assemblyClosed`, after the caller has applied their state changes. Call `engine.refreshHappiness()` after any other external population, memory, conflict or layer mutation. Pass `true` for an immediate resynchronization; otherwise displayed scores move only in elapsed game time. `happinessUpdated` emits independent snapshots.

Each need blends home (Euclidean radius 2) and route samples using configured 0.6/0.4 weights. Routes currently use the containing district's cell average, with radius 6 fallback for homes outside districts or maps without districts. When districts overlap, the first containing district wins. Layer sampling uses row-prefix sums equivalent to `sampleLayers`; district means use `sampleLayers` directly. Needs are converted separately for home and route, clamped, then blended. No route finding is performed.

Night/midnight amplify noise by 1.5 for quiet; night safety uses light and activity capped at 60, while daytime safety is 70. Mobility is `100 - 0.5 * traffic`. The `dones_nit` group and any protagonist in that group always use night layers, regardless of the current period. A protagonist's `aiModifier` plus all memory modifiers is clamped once to configured ±15 before the final 0–100 limit. Policy group/indicator deltas are not added as extra modifiers in this task's explicit formulas; policy layer effects are already included.

Residential shares are: young 12%, older 18%, families 25%, women at night 10%, reduced mobility 6%, newcomers 11%, students 12%, merchants 6%. These fractional weights add to 100% without rounding away small groups. Commercial jobs add `jobs * occupancy` merchants. Move these constants into configuration when contracts permit. Group happiness averages these sites by people; protagonists are added separately to general happiness with the configured weight of 3 each. Empty groups and an empty overall population use a neutral 50. Inclusion is the minimum of the eight group scores. Residential building satisfaction averages its local group targets using the same shares.

General/group/protagonist and building scores use `target + (current - target) * exp(-dt / smoothingGameSeconds)`. The configured 3 seconds are a time constant (63% of a change after 3 s, 95% after 9 s), with frame-independent movement and no movement in pause. Income integrates that same happiness curve analytically within each period, so splitting an advance into smaller frames does not change money. Indicators are refreshed from displayed happiness and current layers; home metrics count fractional residential sites, commercial workers at their shops and one person per protagonist (the ×3 weighting applies only to general happiness). A deep-copied history snapshot is recorded at initialization and each new day, including multi-day skips.

Forecast actions are `{ kind: 'placeItem', itemId, cell }`, `{ kind: 'removeItem', uid }`, `{ kind: 'drawRoad', itemId, cells }` or `{ kind: 'activatePolicy', id, scope? }`. Output is `{ valid, byGroup, byProtagonist }`, where each number is target-after minus target-before, without smoothing. Grid/unlock validation remains the caller's responsibility. Forecasts and perspective maps never mutate the source state or map.

For UI integration, pass `engine.state.happiness` plus absolute elapsed game seconds to `HappinessBar`, `engine.state.indicators` to `IndicatorsPanel`, forecast deltas to `ForecastBadge`, and a protagonist plus `engine.targets.needsByProtagonist[id]` to `ProtagonistCard`. Components depend on core data shapes and are not connected to `main.ts`.

The caller validates placement, access and unlocks with the grid module before buying. `buyRoad(itemId, cells)` requires a road catalog entry; `buyItem(itemId, cell)` accepts placed services/furniture/transport, excluding roads, zones and bike overlays. Road costs are per cell. All action arguments follow the corresponding pure function after the `state` argument. Activating a policy requires funds for one game minute but has no upfront charge: ongoing maintenance is charged as time advances. Policy costs/income and layer effects follow their weekday and period schedules. Policy income is part of gross income before the happiness multiplier.

`GameState` has no bus-line or event calendar fields yet. Pass `{ busLineCount, eventActive }` to `getEconomy` / `Engine.advance` / `Engine.skipToPeriod` until those contracts exist. Defaults are zero lines and no event. Event-only stage income remains off by default, while stage maintenance is always charged. The caller must split an advance if the event flag changes partway through it.

## Layer conventions and provisional balance

Point sources use Euclidean distance and `delta * (1 - distance / radius)`, including the center and excluding influence at the outer edge. Radius zero changes the center only. Values are clamped to 0–100 after all sources are added. Commercial emissions scale with occupancy. Policy layer effects apply once, uniformly within city/cell scope; their radius does not spread beyond that scope. Saved resolution effects remain radial and honor their periods.

Pending integrator migration into `balance.json` / `BalanceConfig`, `BASE_LAYERS` supplies noise/light/activity/traffic = 0 and cleanliness/accessibility = 50. `options.base` overrides these without editing contracts. Provisional road traffic is 10 for Carrer, 20 for Avinguda and 0 for Vianants. Road noise uses catalog effects (5 / 10 / −8); Vianants adds no traffic noise. This is a statistical placeholder for task 010.

Automatic pause reasons are held outside `GameState` in a WeakMap and are not serialized. A game saved while paused loads at speed 0; the UI can explicitly choose a speed when the saved modal is no longer open. The save key is `ciutat-compartida:save`. Validation covers version, top-level state collections, time consistency and numeric summaries; it is not a full untrusted-import schema validator.

## Verification

From `frontend/`:

```sh
npm run build
npm test
npm test -- src/engine/engine.test.ts --reporter=verbose
npm test -- src/engine/satisfaction.test.ts --reporter=verbose
```

The performance case warms up 20 runs, then measures 100 full recalculations with 300 sources (150 event stages and 150 streetlights) on a 64 × 48 map at night. It prints mean, p95 and maximum in milliseconds; mean and p95 must stay below 10 ms. Results depend on the machine and are documented in task 003.

The satisfaction performance test measures forecasts (<30 ms) and perspectives (<50 ms) on 64 × 48 with 200 homes and 300 sources, including a district and a separate radius-6 fallback check. It warms up 5 calls and measures 20 calls per operation, asserting mean and p95 limits. Task 005 records the measured values and browser verification at 844 × 390.
- `land.ts` (task 020): land value grid, rent, wages, household wealth, daily rent check (displacement) and wealth heatmap. `Engine.setTaxes`, `Engine.checkRents` (runs every morning), `Engine.landValue()`, `Engine.wealthGrid()`. Tests: `land.test.ts`.
- `scope.ts` (task 014): `primaryLayer(item)`, `layerDifference()` (diff map, positive = better), `summarizeScope()`, `homeProblems()` (3 main causes per unhappy home). `forecast.ts` also returns per-home deltas and the strongest period; `simulateAction()` applies an action to a copy.
- `calendar.ts` (task 019): dates (day 0 = Monday 1 May), festivals from `config/events.json`, festival layers/group deltas/commerce and visitors multipliers, preparations (`Engine.buyPreparation`), `Engine.skipToFestival()`. Tests: `calendar.test.ts`.
