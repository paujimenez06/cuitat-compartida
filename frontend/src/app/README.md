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

`shortcuts.ts` maps keys to game actions:

- Espai: pause.
- 1, 2, 3: speed.
- Esc: cancel.
- Ctrl+Z: undo.
- L: layers.

`showKeyHelp` draws the **Controls** panel at the bottom right, on PCs only. It lists every control: W A S D and the arrows to move, Q E to turn, R F to zoom, T G for height, Shift to go faster, plus the game keys above.

- While it is open, the key being pressed lights up.
- It has three states, saved in `localStorage` (`ciutat-compartida:key-help`):
  - open;
  - folded to a small ⌨ tab with its × (the – button);
  - closed (the × button).
- **H** opens or closes it, and Menú → Ajuda → «Mostrar els controls a la pantalla» brings it back (window event `cc:show-key-help`).
- On small screens (under 900 px wide or 560 px tall) it starts closed.
- When a window is open, only the tab shows.

The camera movement itself (including T/G, which changes the camera's angle above the ground) is in `render/cameraKeys.ts`.
