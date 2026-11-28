# Zoning, demand and growth

Pure TypeScript simulation over `GameState` and grid coordinates. Production files use shared contracts and the pure grid helpers; they do not import Three.js, access the DOM or connect to the `Engine` facade.

- `constants.ts`: provisional demand, placement and growth tuning pending integrator migration into config.
- `types.ts`: `SimConfig` (balance/catalog), structural R/C/T `Demand`, and `GrowthChanges`.
- `zones.ts`: `paintZones`, `unpaintZones`, and the read-only `planZonePaint` used by previews. `canZoneCell` checks grass, bounds, current roads/buildings/items (including catalog footprints), and Manhattan road distance ≤2. Duplicate cells are ignored. Only newly zoned cells cost money; rezoning vacant cells is free. Insufficient funds reject the entire batch, including free repaints. Successful changes add one Catalan decision record; failed/no-op actions change nothing. Unpainting never removes buildings or refunds money.
- `demand.ts`: `computeDemand(state)` returns bounded 0–100 R/C/T demand. Employment includes commercial/work jobs weighted by occupancy, while commercial demand counts commercial buildings. Residents include all building residents, including Jordi above his bar.
- `growth.ts`: `growthTick(state, map, gameSeconds, config)` mutates buildings and returns transition snapshots in `created`, `densified`, `emptied`, `reoccupied`. It consumes **game seconds**, so callers must apply speed exactly once. It splits time at growth intervals and lifecycle deadlines. `resetGrowth(state)` resets module counters if reusing a state object for a new simulation.
- `index.ts`: public simulation exports.
- `zones.test.ts`, `demand.test.ts`, `growth.test.ts`: transactional painting, exact thresholds, real-map starting demand, typed placement, preference order, seeded determinism and frame partitioning. `test-fixtures.ts` is test-only setup using the existing pure state initializer; no production function depends on it.

Terrain in `map` is the immutable geographic truth; live roads/items/buildings come from `state`. New plots require grass, but an existing vacant residential building may be reoccupied without repainting its original map cell. The test harness keeps a separate map clone for its renderer occupancy mask.

## Demand and provisional constants

Workers = .5 × residents. Equilibrium is 50. R uses a 50× relative jobs gap plus .5× (general happiness−50); C targets one shop per 25 residents with a 100× relative gap; T uses a 100× relative workers/jobs gap. All results clamp to 0–100.

Task 004's initial-demand requirement contradicts its R formula: 50 residents, 3 occupied jobs and happiness 60 yield **R=11**, while T=100. A documented starter exception therefore floors R at **60** for `poble` with 1–50 residents. It turns off above 50 residents or at another milestone; the formulas are otherwise unchanged. Initial demand is R=60/C=100/T=100. This decision is highlighted in the task report for supervisor review.

Every **4 game seconds**, each zone type with demand **>55** can create `min(3, ceil((demand−55)/15))` buildings. Candidate order is distance to a road, Manhattan distance to the initial town centre, then y/x. Initial centre is the mean of the map's initial building cells (map centre if none). Residential buildings have **4–6** residents; commercial has **3** jobs; work has **8**. Initial occupancy is demand/100, density 1, satisfaction **60**. An LCG advances `state.randomSeed` once per new building (1664525, 1013904223, modulus 2³²); no `Math.random`, wall clock or shared cross-game counter is used. UIDs include type, cell and resulting seed.

Residential density needs satisfaction **>70** for **one full game day** and residential demand **>60**. Each level needs another day. Population is base residents × new density, so a 5-resident house becomes 10 then 15. The happy timer resets at satisfaction ≤70; sufficient happiness may accumulate while demand is low. Residential abandonment uses `balance.happiness.abandonBelow` and `abandonAfterDays` (currently <25 for two days), resets when satisfaction reaches the threshold, and leaves the empty building/zone in place. Recovery requires satisfaction **≥50**, R **>55**, and road distance ≤2 at a growth boundary; it restores remembered base population × density. Commercial/work buildings do not densify or empty in this task.

Fractional interval remainders and per-building timers/base population live in a `WeakMap` keyed by the state object, as allowed by the task. Replacing/loading `GameState` starts fresh timers; seed continuity alone is saved. A contract request documents persisting this runtime data for exact future save/load continuity. No core schema has been changed.

## Verification

From `frontend/`: `npm run build`, `npm test`, or `npm test -- src/sim`. Use `npm run dev -- --host` for the disposable harness: paint Residencial, Comercial and Treball by dragging beside streets, then enable ×4. Population and R/C/T bars update as buildings appear. Satisfaction, economy integration, milestone gates and the Engine connection remain later tasks.
