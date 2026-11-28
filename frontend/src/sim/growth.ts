import type { Building, GameState, MapData, ZoneType } from "../core/contracts";
import { computeDemand } from "./demand";
import { canZoneCell, cellKey, distanceToRoad } from "./zones";
import { frontageSide, hasFrontage } from "../engine/grid";
import { variantFromUid } from "../engine/city";
import {
  COMMERCIAL_JOBS,
  DEMAND_PER_ADDITIONAL_BUILDING,
  DENSIFY_AFTER_DAYS,
  DENSIFY_DEMAND_THRESHOLD,
  DENSIFY_SATISFACTION_THRESHOLD,
  EPSILON,
  GROWTH_DEMAND_THRESHOLD,
  GROWTH_INTERVAL,
  INITIAL_SATISFACTION,
  MAX_NEW_BUILDINGS_PER_TYPE,
  REOCCUPY_SATISFACTION_THRESHOLD,
  RESIDENTIAL_MAX_RESIDENTS,
  RESIDENTIAL_MIN_RESIDENTS,
  WORK_JOBS,
} from "./constants";
import type { GrowthChanges, SimConfig } from "./types";

interface BuildingTimer {
  happySeconds: number;
  unhappySeconds: number;
  baseResidents: number;
}
interface Runtime {
  remainder: number;
  timers: Map<string, BuildingTimer>;
}
const runtimes = new WeakMap<GameState, Runtime>();
const TYPES: readonly ZoneType[] = ["residential", "commercial", "work"];

function timerFor(runtime: Runtime, building: Building): BuildingTimer {
  let timer = runtime.timers.get(building.uid);
  if (!timer) {
    timer = {
      happySeconds: 0,
      unhappySeconds: 0,
      baseResidents:
        building.residents > 0
          ? Math.max(1, Math.round(building.residents / building.density))
          : RESIDENTIAL_MIN_RESIDENTS,
    };
    runtime.timers.set(building.uid, timer);
  }
  return timer;
}

function nextRandom(state: GameState): number {
  state.randomSeed = (Math.imul(state.randomSeed, 1664525) + 1013904223) >>> 0;
  return state.randomSeed / 4294967296;
}

/** Split at lifecycle deadlines as well as growth intervals, independent of frame size. */
function lifecycleDeadline(
  state: GameState,
  config: SimConfig,
  runtime: Runtime,
): number {
  const demand = computeDemand(state);
  const happyDuration = config.balance.time.daySeconds * DENSIFY_AFTER_DAYS;
  const unhappyDuration =
    config.balance.time.daySeconds * config.balance.happiness.abandonAfterDays;
  let deadline = Infinity;
  for (const building of state.buildings) {
    if (
      building.zone !== "residential" ||
      building.residents <= 0 ||
      building.occupancy <= 0
    )
      continue;
    const timer = timerFor(runtime, building);
    if (building.satisfaction < config.balance.happiness.abandonBelow) {
      deadline = Math.min(
        deadline,
        Math.max(0, unhappyDuration - timer.unhappySeconds),
      );
    }
    if (
      building.satisfaction > DENSIFY_SATISFACTION_THRESHOLD &&
      building.density < 3 &&
      demand.residential > DENSIFY_DEMAND_THRESHOLD
    ) {
      deadline = Math.min(
        deadline,
        Math.max(0, happyDuration - timer.happySeconds),
      );
    }
  }
  return deadline;
}

function lifecycle(
  state: GameState,
  seconds: number,
  config: SimConfig,
  runtime: Runtime,
  changed: GrowthChanges,
): void {
  const demand = computeDemand(state);
  const daySeconds = config.balance.time.daySeconds;
  for (const building of state.buildings) {
    if (building.zone !== "residential") continue;
    const timer = timerFor(runtime, building);
    if (building.residents <= 0 || building.occupancy <= 0) {
      timer.happySeconds = 0;
      timer.unhappySeconds = 0;
      continue;
    }
    timer.happySeconds =
      building.satisfaction > DENSIFY_SATISFACTION_THRESHOLD
        ? Math.min(
            timer.happySeconds + seconds,
            daySeconds * DENSIFY_AFTER_DAYS,
          )
        : 0;
    timer.unhappySeconds =
      building.satisfaction < config.balance.happiness.abandonBelow
        ? timer.unhappySeconds + seconds
        : 0;
    if (
      timer.unhappySeconds + EPSILON >=
        config.balance.happiness.abandonAfterDays * daySeconds &&
      building.satisfaction < config.balance.happiness.abandonBelow
    ) {
      building.residents = 0;
      building.occupancy = 0;
      timer.unhappySeconds = 0;
      timer.happySeconds = 0;
      changed.emptied.push(structuredClone(building));
    } else if (
      building.density < 3 &&
      timer.happySeconds + EPSILON >= daySeconds * DENSIFY_AFTER_DAYS &&
      demand.residential > DENSIFY_DEMAND_THRESHOLD
    ) {
      building.density = building.density === 1 ? 2 : 3;
      building.residents = timer.baseResidents * building.density;
      timer.happySeconds = 0;
      changed.densified.push(structuredClone(building));
    }
  }
}

function grow(
  state: GameState,
  map: MapData,
  config: SimConfig,
  runtime: Runtime,
  changed: GrowthChanges,
): void {
  // Buildings that lose their street are emptied by the demolition itself (engine/city.ts).
  const demand = computeDemand(state);
  for (const building of state.buildings) {
    if (
      building.zone === "residential" &&
      building.residents === 0 &&
      building.occupancy === 0 &&
      building.satisfaction >= REOCCUPY_SATISFACTION_THRESHOLD &&
      demand.residential > GROWTH_DEMAND_THRESHOLD &&
      hasFrontage(state.roads, building.cell, map)
    ) {
      building.residents =
        timerFor(runtime, building).baseResidents * building.density;
      building.occupancy = demand.residential / 100;
      changed.reoccupied.push(structuredClone(building));
    }
  }
  const centre = map.initialBuildings.length
    ? map.initialBuildings.reduce(
        (sum, building) => ({
          x: sum.x + building.cell.x / map.initialBuildings.length,
          y: sum.y + building.cell.y / map.initialBuildings.length,
        }),
        { x: 0, y: 0 },
      )
    : { x: map.width / 2, y: map.height / 2 };
  const built = new Set(
    state.buildings.map((building) => cellKey(building.cell)),
  );
  for (const type of TYPES) {
    if (demand[type] <= GROWTH_DEMAND_THRESHOLD) continue;
    const count = Math.min(
      MAX_NEW_BUILDINGS_PER_TYPE,
      Math.ceil(
        (demand[type] - GROWTH_DEMAND_THRESHOLD) /
          DEMAND_PER_ADDITIONAL_BUILDING,
      ),
    );
    const candidates = state.zones.filter(
      (zone) =>
        zone.type === type &&
        !built.has(cellKey(zone.cell)) &&
        canZoneCell(state, map, zone.cell, config),
    );
    candidates.sort(
      (a, b) =>
        distanceToRoad(state.roads, a.cell) -
          distanceToRoad(state.roads, b.cell) ||
        Math.abs(a.cell.x - centre.x) +
          Math.abs(a.cell.y - centre.y) -
          (Math.abs(b.cell.x - centre.x) + Math.abs(b.cell.y - centre.y)) ||
        a.cell.y - b.cell.y ||
        a.cell.x - b.cell.x,
    );
    for (const zone of candidates.slice(0, count)) {
      if (built.has(cellKey(zone.cell))) continue;
      const random = nextRandom(state);
      const residents =
        type === "residential"
          ? RESIDENTIAL_MIN_RESIDENTS +
            Math.floor(
              random *
                (RESIDENTIAL_MAX_RESIDENTS - RESIDENTIAL_MIN_RESIDENTS + 1),
            )
          : 0;
      let uid = `sim-${type}-${zone.cell.x}-${zone.cell.y}-${state.randomSeed.toString(16)}`;
      while (state.buildings.some((building) => building.uid === uid))
        uid += "-next";
      const building: Building = {
        uid,
        cell: { ...zone.cell },
        zone: type,
        density: 1,
        residents,
        jobs:
          type === "commercial"
            ? COMMERCIAL_JOBS
            : type === "work"
              ? WORK_JOBS
              : 0,
        occupancy: demand[type] / 100,
        satisfaction: INITIAL_SATISFACTION,
        facing: frontageSide(state.roads, zone.cell, map) ?? "s",
        variant: variantFromUid(uid),
      };
      state.buildings.push(building);
      built.add(cellKey(zone.cell));
      timerFor(runtime, building);
      changed.created.push(structuredClone(building));
    }
  }
}

/** Consumes game time, never wall time or GameTime.speed. Snapshots describe each transition. */
export function growthTick(
  state: GameState,
  map: MapData,
  gameSeconds: number,
  config: SimConfig,
): GrowthChanges {
  const changed: GrowthChanges = {
    created: [],
    densified: [],
    emptied: [],
    reoccupied: [],
  };
  if (!Number.isFinite(gameSeconds) || gameSeconds <= 0) return changed;
  let runtime = runtimes.get(state);
  if (!runtime) {
    runtime = { remainder: 0, timers: new Map() };
    runtimes.set(state, runtime);
  }
  const live = new Set(state.buildings.map((building) => building.uid));
  for (const uid of runtime.timers.keys())
    if (!live.has(uid)) runtime.timers.delete(uid);
  let remaining = gameSeconds;
  while (remaining > EPSILON) {
    const step = Math.min(
      remaining,
      GROWTH_INTERVAL - runtime.remainder,
      lifecycleDeadline(state, config, runtime),
    );
    lifecycle(state, step, config, runtime, changed);
    runtime.remainder += step;
    remaining -= step;
    if (runtime.remainder + EPSILON >= GROWTH_INTERVAL) {
      runtime.remainder = 0;
      grow(state, map, config, runtime, changed);
    }
  }
  return changed;
}

/** Call when restarting a simulation with the same GameState object. New states are isolated automatically. */
export function resetGrowth(state: GameState): void {
  runtimes.delete(state);
}
