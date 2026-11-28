# Temporary map harness

`harness.ts` wires the fixed `ViewAdapter` and typed event bus to the pure grid helpers. It is a disposable test driver, not the future engine, simulation or final UI.

Run `npm install`, `npm run dev -- --host`, `npm run build`, and `npm test` from `frontend/`. `main.ts` loads a cloned map, initializes the view and starts this harness. Hot reload disposes both.

The toolbar offers Moure, Carrer, Avinguda, Vianants, Fanal, Banc, Arbre, Terrassa and Parada de bus. Road drags snap to an axis and preview valid/invalid cells before release. Items validate the entire footprint and road adjacency on tap; a short coloured preview shows their radius. Existing items/buildings block new roads. No money is charged and milestone unlocks are deliberately bypassed. The explicit “Permetre ponts” checkbox enables water crossing only in this driver; the real engine will enforce bridge unlocks.

The day/night button interpolates daylight over 1.4 seconds. Soroll displays a deterministic sample layer computed around streets; it is not the real layer system. Quality toggles shadows/pixelRatio. The canvas remains more than 60% of the 844×390 landscape layout. A live FPS counter reports `requestAnimationFrame` frames over approximately one-second windows; background-tab throttling invalidates measurements, so measure in the foreground.

Sixty seeded sample agents move one orthogonal street edge at a time (47 pedestrians, 10 cars, two bicycles and a bus). Cars and buses avoid pedestrian-only streets. This is only a visual walk, with no destinations, demand or traffic calculation. Reduced-motion preferences freeze this sample. Four protagonists are shown at their homes; clicking a name focuses the camera and opens a bubble. The plaza alert and sample litter incident are clickable. Notifications never assign blame to a collective.

`data-road-count`, `data-item-count`, `data-last-cell` and `data-period` on the visible status element support browser checks; the FPS output exposes the current measured value. No private game state is attached to window globals.

Regenerate the map and **only** protagonist home/work/routine cells with `node scripts/generate-map.mjs`, then run build/tests. Map-validity tests live beside the allowed grid module in `engine/grid.test.ts`.
