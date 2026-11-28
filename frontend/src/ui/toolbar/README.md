# Construction toolbar and category drawer

`Toolbar.ts` owns the seven category buttons plus Enderrocar and Desfer. It updates its active category synchronously before calling the supplied handler; the compositor can still call `setCategory()` to close/synchronize it. Clicking the active category again cancels it. The previous utilities row is an empty compatibility node and is no longer mounted; menu actions belong to task 022's HUD menu. `setUndo()` preserves enabled/disabled state and the action description. `setQuality()` remains a compatibility method without adding another visible quality control.

`toolbar.css` uses the shared glass tokens. At widths ≤900 px, labels are visually hidden and the toolbar is 52 px high with 44 × 44 px buttons. Labels remain accessible through `aria-label` and `title`. A 500 ms pointer hold displays a label without selecting the category; movement beyond 10 px, cancellation, focus loss and teardown clear the hold timer/tooltip. Regular clicks select immediately. Larger screens show icon + label. The bar can scroll horizontally at smaller widths and respects the bottom safe area.

`AssetDrawer.ts` renders cards with catalog icon, name, footprint (including 1×1) and price. Policy cards show city scope and price per minute. Available cards precede all locked groups. Native `details` elements group future items by their unlock milestone, labeled `Properament (Vila)` etc. with the exact count, collapsed on each new rendering. Expanding a group keeps future cards at the end of the same horizontal row. Locked cards explain the milestone and never emit a construction action. Bus-line creation obeys its Vila unlock and uses the same grouping.

Only the Zones drawer mounts `DemandBars`, with current R/C/T values supplied through `updateDemand()`. Values survive category changes and continue updating while Zones is open, without rebuilding the cards every frame. The small percentages are shown in the drawer; the same DemandBars widget retains its existing compact presentation outside it. Task 022 removes the old HUD demand mount; this task does not edit `hud/`.

The drawer closes on map pointerdown (`#stage`) and tells the compositor to clear category selection. A pointer inside the drawer, toolbar or another panel does not dismiss it. The pointer listener, tooltip timers, demand widget and component roots are released by `destroy()`. `GameUI.ts` only wires demand updates, map dismissal, removal of the former utilities mount and component cleanup.

`asset-drawer.css` keeps a single row with horizontal overflow, including future groups and the Zones demand area. All button and disclosure targets are at least 44 px on mobile. The styles are local to the toolbar/drawer and do not alter HUD, panels or map rendering.

## Verification

From `frontend/`:

```sh
npm run build
npm test
npm test -- src/ui/toolbar/toolbar.test.ts
```

The happy-dom tests cover immediate category state, active-category cancellation, delegation of editing actions, 500 ms holds and cancellation, available-before-locked ordering, collapsed groups/counts, unlock transitions, Zones-only demand and live updates, catalog selection and map dismissal/cleanup.

Browser QA opens Serveis at 1280 × 720 and 844 × 390, then Zones with demand, expands a future group, closes the drawer by touching the map and verifies the long-press label. Task 023 records measurements and screenshots in `docs/tasks/img/023-*.png`. The local automation script is a temporary development check in `/private/tmp/cuitat-023-browser/check.mjs`, not a project dependency or production entry point.
