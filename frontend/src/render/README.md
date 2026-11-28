# Three.js view adapter

`ThreeView.ts` implements the entire `ViewAdapter` from `core/contracts.ts`. It receives a container and logical `MapData`; no renderer module imports engine code or chooses placement rules.

- `terrain.ts`: cell-centre/world conversion, canvas-painted terrain and curved Segre, procedural Seu Vella, interpolated heat overlay. A layer's 0–100 values remain engine inputs. Noise/traffic use high=red; other layers and perspectives use low=red.
- `instances.ts`: shared primitive geometry, day/night materials and reusable instance buffers. All repeated roads, building parts, windows, furniture and agents are instanced. Resources belong to the view and are released by `dispose()`.
- `models.ts`: low-poly streets, bridge decks/rails, zone-coloured buildings, terracotta roofs, commercial awnings, all 21 catalog objects and agent shapes. Unknown item IDs use a box plus a floating diamond icon. Density sets building height. Protagonists are enlarged markers above the roof when their supplied position is inside a building, keeping them visible without changing grid coordinates.
- `overlays.ts`: projected district/river names, interactive protagonist labels, alerts, incidents and speech bubbles. At most two bubbles survive, each for five seconds. Text uses `textContent`.
- `input.ts`: grid raycast and pointer ownership. A drag threshold of six pixels suppresses accidental taps. The endpoint snaps to the dominant axis. A second pointer or cancellation aborts construction and clears previews.
- `input.test.ts`: ray projection, tap threshold, one-finger road drag, second-finger cancellation and listener disposal, using synthetic pointer events. These are input unit tests, not a physical-device test.

Run `npm run build` and `npm test` from `frontend/`; `npm run dev -- --host` opens the temporary harness. Mouse: left drag pans, wheel zooms, right drag rotates. Touch: one finger pans; two fingers zoom/rotate through `MapControls`. Arrow keys pan; Ctrl/Shift + arrow rotates. Distance is limited to 7–100 world units; inclination to .3–1.22 radians.

To enable street drawing, the caller subscribes to `onStraightDrag` **only while a road tool is selected**, and unsubscribes when switching to navigation/items. This uses the existing contract rather than adding a tool-state API. During a road drag, one-pointer panning is disabled while native two-finger camera handling remains available. Preview calls (`done=false`) and release (`done=true`) go to the caller, which validates and paints the result.

Continuous daylight is supplied through `setDayProgress` (0–1); `setPeriod` picks a representative value. There is one shadow-casting directional light. Low quality disables shadows and uses pixelRatio 1; high quality caps it at 1.75. `setAgents` truncates input at 150. `dispose()` cancels animation, controls, resize observation, input listeners, bubble timers, HTML, instance buffers, textures, geometries, materials and shadow resources. Hot reload exercises this lifecycle.

The visual approach follows `docs/prototype/lleida3d.html`. No external assets, geographic data or additional production dependencies are required. Browser/touch verification and measured FPS are recorded in task 002's report.
- `monuments.ts` (task 016): models of big items (parks 2×2/3×3/4×4, school, market, civic centre, stage) and monuments, built around the centre of their footprint.
