# Temporary map harness

`harness.ts` wires the fixed `ViewAdapter` and typed event bus to grid helpers, zone growth, statistical traffic, routed visible agents and the mandate modal. It is a disposable driver, with no connection to the Engine facade or final application UI.

Run `npm install`, `npm run dev -- --host`, `npm run build`, and `npm test` from `frontend/`. `main.ts` loads a cloned map, initializes the view and starts this harness. Hot reload disposes both.

The toolbar offers Moure, Carrer, Avinguda, Vianants, Residencial, Comercial, Treball, Fanal, Banc, Arbre, Terrassa and Parada de bus. Both road and zone drags snap to an axis. Zone previews use `planZonePaint`, and release calls `paintZones`: only free grass within Manhattan distance 2 of a road is eligible. The catalog charges newly zoned cells atomically (current zone prices are zero), with free repainting of vacant cells. New streets/items clear overlapping empty zoning; buildings remain protected. Road/item purchases still use the old free harness behaviour, and milestone unlocks remain bypassed. The “Permetre ponts” checkbox is only a driver override; the real engine will enforce bridge unlocks.

`DemandBars` shows R/C/T demand with Catalan tooltips beside total population and building count. Enable the provisional ×4 button to multiply game seconds before calling `growthTick`; the simulation does not multiply speed again. It creates buildings every four game seconds, and the driver repaints unbuilt zones/buildings and emits `buildingsChanged`. The initial city has starter residential/commercial/work demand; after initial housing growth it needs additional employment, so paint all three zone types to keep the city expanding. Numeric happiness now refreshes with changes for mandate inspection; full route-based satisfaction integration stays outside this driver.

The harness builds a temporary `GameState` using the initial map and a 5,000 € zoning budget. It keeps immutable terrain for sim validation and a separate occupancy mask for renderer/grid interactions. It advances a provisional clock for decision days/growth; the day/night switch also advances the clock to the next night/morning. Period changes update the scene, traffic and visible sample. The first RAF delta is clamped at zero because its timestamp may precede synchronous initialization in the same browser frame. There is no tax integration or persistence. Clock skips are a driver shortcut, not an Engine replay of every skipped growth interval.

The day/night button interpolates daylight over 1.4 seconds. Soroll and Trànsit now use `computeLayers` with the actual traffic grid; selecting one deselects the other. Quality toggles shadows/pixelRatio. The canvas remains the background at 844×390; the bus/bike editor uses less than 40% of its width. A live FPS counter reports RAF frames over approximately one-second windows; background-tab throttling invalidates measurements, so measure in the foreground.

`createTrafficSimulation` recalculates only after roads, buildings, items, bus lines or the period/weekday change. Its real routed trips feed `createAgentSimulation`, at most 150 pedestrians/cars/bikes/buses. Reduced-motion preferences freeze this sample. Four protagonists are shown at their homes; clicking a name focuses the camera and opens a bubble. The plaza alert and sample litter incident are clickable. Notifications never assign blame to a collective.

`data-road-count`, `data-item-count`, `data-last-cell`, `data-period`, `data-zone-count`, `data-building-count`, `data-growth-speed`, `data-traffic-revision`, `data-trip-modes`, `data-bus-lines`, `data-average-trip-seconds`, `data-agent-count`, `data-agent-kinds` and a four-agent `data-agent-sample` on the status element support browser checks. These are explicit disposable-driver observations, not window globals. Population/demand/FPS remain accessible. RAF callbacks, subscriptions, buttons, previews, timers, DemandBars and the mandate modal are released on teardown.

## Bus and bike tools

Choose **Línia de bus**, then tap roads or placed bus stops in order. The editor also offers a road selector and **Afegir parada** as a touch/keyboard alternative. At least two distinct stops enable **Crear línia**. Disconnected or pedestrian-only paths are rejected; a successful circular line is added to state and immediately changes traffic. **Retirar darrera línia** removes the last created line. The editor shows the number of lines and bus mode share. `busLines.length` is supplied to the economy helper when computing the cost indicator; normal Engine upkeep integration is the integrator's job.

Choose **Carril bici** and drag along an existing straight street, or use its start/end selectors and **Afegir carril**. It marks the selected roads with `bikeLane`, repaints them and recomputes modes. The driver retains its existing free road/item behavior and bypasses unlocks; it now records construction decisions and measured group-target differences for the review.

Reproduce all four modes on the initial village: add a bike lane from **5,25 to 23,25**, then a bus line with stops **6,21 → 6,25 → 20,25**. During morning this leaves short walking trips, long trips served by bus, bike trips on the lower street, and cars from other homes. Browser verification observed all four modes in a sample of 51 agents. Use Montse/Laia to centre the town and the wheel to zoom. Trànsit shows the resulting heatmap.

## Mandate review

**Balanç del mandat** opens the full-screen `MandateReview` and pauses simulation time. It shows nine raw indicators in an SVG radar, the strongest/recent decisions with group winners/losers, eight SVG happiness timelines and a chronicle area. The main content scrolls on 844×390 while the heading and closing sentence/Continuar remain visible. Small nonzero changes retain their sign rather than showing misleading “+0”. Continue or Escape closes it, restores focus and resumes the prior speed.

The driver computes numeric happiness targets after changes and records a snapshot at initialization and each new day. It updates noise from real traffic layers and uses `clamp(100 − 2 × averageTripSeconds, 0, 100)` as a provisional travel-time mobility display. Full satisfaction along real routes and application integration stay with the integrator, per the task. The night/morning buttons can advance two days to produce three real history samples for inspection, without fabricated history entries.

`buildMandateReview(state, fromDay, toDay)` (new `engine/mandate.ts`) returns copied group start/end/difference, up to five ranked decisions, current indicators and in-range history. Days are inclusive, zero-based; invalid ranges throw. Boundary happiness uses the latest stored snapshot at or before the boundary, or the earliest available snapshot if none precedes it; with no history it uses current happiness. Impact magnitude is sum of absolute individual effects, with recent construction/policy/zone/bus records filling remaining slots. Protagonist effects map to their present group memberships; opposing effects on one group are netted before listing winners/losers.

`MandateReview` is exported directly from `ui/MandateReview.ts`, as editing other UI exports is outside scope. Its lifecycle is `mount(container)`, `update({ review, chronicle, protagonistNames?, onContinue? })`, `destroy()`. The modal accepts the helper's structural result plus `ChronicleResponse | null`; null shows “Els veïns encara estan escrivint…”, otherwise up to three neighbor voices are rendered safely as text. Its scoped CSS and SVG need no extra stylesheet/dependency. No single aggregate score is produced. The driver passes null, since requesting the AI chronicle belongs to task 008.

Regenerate the map and **only** protagonist home/work/routine cells with `node scripts/generate-map.mjs`, then run build/tests. Map-validity tests live beside the allowed grid module in `engine/grid.test.ts`.

## Rendimiento (tarea 033)

- `fps.ts`: contador de desarrollo que aparece con `?fps` (esquina inferior izquierda). Muestra fps medios del último segundo, el percentil 5 % de los últimos 10 s, llamadas de dibujo y triángulos (`renderer.info.render`), ms de lógica por frame (lo que hace `app.ts` en su bucle: `engine.advance`, repintar, problemas, HUD) y cuántas veces por segundo se actualiza el HUD y cuánto tarda. También deja el último resultado en `window.__perf`. Solo en `npm run dev`.
- `measure.mjs`: mide sin abrir el navegador a mano, con Chrome headless y el protocolo de DevTools. Ver `docs/RENDIMENT.md` para los comandos.
- `?uims=150` (solo dev) vuelve a la frecuencia antigua del HUD (cada 150 ms) para comparar antes/después.
- Probar: `npm test` (tests de `fps.test.ts` y `app/uiRefresh.test.ts`).
