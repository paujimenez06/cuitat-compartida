# Visible routed agents

Pure TypeScript with no DOM, Three.js or wall-clock dependence. This is a visual sample; traffic remains the statistical result from `sim`, and moving the sample never changes city numbers.

- `index.ts`: `createAgentSimulation(state, traffic, options?)` returns `{ update(dtGameSeconds), snapshot() }`. The structural `AgentTrafficInput` accepts the trip/routes portion of `TrafficGrid`, using core `Cell`, `BusLine`, `AgentSnapshot` and group/mode types. The shared traffic-contract request is recorded for the integrator; there is no production import from `sim`.
- `agents.test.ts`: sample limits and mode representation, fractional positions/sidewalk offsets, defensive snapshots and state purity, frame partitioning, bus speed/dwell, reduced dawn counts, large time steps and the 150-agent performance measurement.

Call `update` with **game seconds**: apply speed once in the host. Zero means no movement; negative/non-finite values throw. The host should recreate the sample only after a relevant traffic result changes. To preserve its phase through such a refresh, call `update` with absolute elapsed game seconds once on the new instance, then resume with deltas. `snapshot()` returns fresh `AgentSnapshot` objects for `view.setAgents`, with fractional grid positions and a heading in radians.

The sample stays at or below `balance.render.maximumVisibleAgents` (150); `options.maximumVisibleAgents` can reduce it further. Its budget grows with trip volume and is much smaller at dawn. Modes present in routed demand and valid bus lines receive a sample, allocated across routes by person-distance. Initialization is seeded from `state.randomSeed` without mutating it, so equal inputs reproduce equal movement. Empty traffic has no agents; an operating empty bus line can still show a bus.

Non-bus samples follow their real trip and return on the same legal route, avoiding teleportation at the endpoints. Buses loop on their saved, validated circular line, move at constant speed and wait one game second whenever they reach a stop. Binary search over precomputed segment times handles large deltas without a per-edge stepping loop. Pedestrians interpolate an offset towards the sidewalk; other modes remain on the street centreline. Pedestrians retain the trip's collective; care samples without a group get a deterministic varied group color. Car/bike/bus group IDs are null. The renderer continues to own all geometry and colors.

Provisional visual speeds mirror traffic estimates: walking 0.8, bike 1.8, car 2.2 and bus 1.6 grid cells per game second. Move both mirrors into shared configuration when the integrator extends its schema. The harness honors reduced-motion preferences by freezing visible positions, while keeping city statistics active.

From `frontend/`:

```sh
npm run build
npm test
npm test -- src/citizens/agents.test.ts --reporter=verbose
```

The benchmark warms up 100 frames and measures 1,000 calls to `update(1/60)` **plus** `snapshot()` for 150 agents. It reports the combined per-frame mean (an upper bound on `update` alone), with a 5 ms regression limit. Task 010 records the actual measurement and mobile screenshots.
