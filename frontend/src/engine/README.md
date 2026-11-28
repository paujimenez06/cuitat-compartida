# Pure game engine

This module owns game state, game time, money, spatial layers and persistence.
It uses grid coordinates and shared contracts, with no rendering or browser globals.

## Files

- `state.ts`: `createGame(map, config?)`, `EngineConfig` and `defaultConfig`. Copies the initial roads, buildings, items and Poble protagonists; initializes money and a deterministic seed (default `1`). Initial happiness/indicators are placeholders for task 005.
- `time.ts`: `advance(state, realSeconds, balance?)`, `setSpeed`, `pause(state, reason)`, `resume`, and `skipToPeriod`. Results contain actual elapsed `gameSeconds` and all period changes with independent time snapshots. `advanceGameSeconds` also accepts hooks for boundary-aware integration.
- `economy.ts`: `getEconomy(state, config?, options?)` returns income, maintenance and net per game second. Financial actions return the purchased object/roads or `null`; removals/deactivation return booleans. Successful actions append a Catalan `DecisionRecord`; failed actions leave state untouched.
- `layers.ts`: `computeLayers(map, state, period, config?, options?)` returns a `LayerGrid` with dimensions and six `Float32Array` fields, indexed as `y * width + x`. `sampleLayers(grid, cells)` averages valid cells, returning zeroes for an empty sample.
- `save.ts`: versioned JSON serialization plus `saveGame(storage, state)` / `loadGame(storage)`. Storage is injected via the minimal `SaveStorage` interface. Missing, unsupported or malformed saves load as `null`; direct `deserialize` throws. Storage read/write failures propagate.
- `index.ts`: `Engine` facade, action events, per-boundary economy integration, clock controls and persistence. Re-exports the pure functions and types.
- `engine.test.ts`: synthetic 12 × 8 map tests, integration/event tests and a 64 × 48 layer performance test.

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
```

The performance case warms up 20 runs, then measures 100 full recalculations with 300 sources (150 event stages and 150 streetlights) on a 64 × 48 map at night. It prints mean, p95 and maximum in milliseconds; mean and p95 must stay below 10 ms. Results depend on the machine and are documented in task 003.
