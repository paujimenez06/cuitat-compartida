# Game composition helpers

`../app.ts` creates the real Engine, EventBus, ThreeView and GameUI; it advances
simulation through requestAnimationFrame, maps game time to renderer daylight,
tracks dirty scene collections, orchestrates placement/policy confirmation and
owns persistence and disposal. It calls public engine APIs and shared events.

`build.ts` derives a current occupancy mask without changing imported terrain,
validates footprints/adjacency with engine/grid.ts, checks milestone unlocks and
calculates the road/bridge preview price. `build.test.ts` tests these boundaries
and the optional bridgeCells argument to the public economy.buyRoad function.

The Engine.buyRoad wrapper is outside task 006's permitted scope. Ordinary
streets use that wrapper; bridge crossings call the exported economy.buyRoad
with bridgeCells, then the public refreshHappiness method and roadDrawn event.
No contracts or other engine functions were changed.

Run `npm run build` and `npm test` from frontend/. Browser entry points are `/`
(game), `/dev.html` (original harness), and `/ui-preview.html` (component preview).
- `missions.ts` (task 015): tutorial missions driven by bus events, rewards, saved in `state.missions`.
- `walk.ts` (task 015): exploratory walk route, `/api/walk` request and local reading.
- `uiRefresh.ts`: el HUD se actualiza 1 vez por segundo real; las acciones del jugador lo actualizan al momento (tarea 033). Test: `uiRefresh.test.ts`.
