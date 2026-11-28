import type { Cell, Franja, GameState, LayerId, LayerValues, MapData } from '../core/contracts';
import { policyApplies } from './economy';
import { festivalLayerSources } from './calendar';
import { defaultConfig, type EngineConfig } from './state';

export const LAYER_IDS: readonly LayerId[] = ['noise', 'light', 'activity', 'cleanliness', 'accessibility', 'traffic'];
// Provisional balance values until the integrator adds them to BalanceConfig.
// Base values: moonlight and windows (light), people around (activity), background hum (noise).
export const BASE_LAYERS: Readonly<LayerValues> = {
  noise: 5, light: 12, activity: 12, cleanliness: 50, accessibility: 50, traffic: 0,
};
export const ROAD_TRAFFIC = { carrer: 10, avinguda: 20, vianants: 0 } as const;
export type LayerGrid = Record<LayerId, Float32Array> & { width: number; height: number };
export interface TrafficLayerInput { width: number; height: number; period: Franja; values: Float32Array }
export interface LayerOptions { base?: Partial<LayerValues>; traffic?: TrafficLayerInput }

export function computeLayers(map: MapData, state: GameState, period: Franja,
  config: EngineConfig = defaultConfig, options: LayerOptions = {}): LayerGrid {
  const { width, height } = map;
  const traffic = options.traffic;
  if (traffic && (traffic.width !== width || traffic.height !== height || traffic.values.length !== width * height || traffic.period !== period)) {
    throw new Error('Traffic dimensions or period do not match layers');
  }
  const grid = { width, height } as LayerGrid;
  for (const layer of LAYER_IDS) grid[layer] = new Float32Array(width * height).fill(options.base?.[layer] ?? BASE_LAYERS[layer]);
  const catalog = new Map(config.catalog.map(item => [item.id, item]));

  // Visit only each source's bounding box, rather than every cell for every source.
  function add(layer: LayerId, center: Cell, radius: number, delta: number): void {
    if (!Number.isFinite(radius) || radius < 0 || !Number.isFinite(delta)) return;
    const values = grid[layer];
    for (let y = Math.max(0, Math.ceil(center.y - radius)); y <= Math.min(height - 1, Math.floor(center.y + radius)); y++) {
      for (let x = Math.max(0, Math.ceil(center.x - radius)); x <= Math.min(width - 1, Math.floor(center.x + radius)); x++) {
        const distance = Math.hypot(x - center.x, y - center.y);
        if (distance > radius) continue;
        values[y * width + x] += delta * (radius === 0 ? 1 : 1 - distance / radius);
      }
    }
  }
  function catalogEffects(id: string, center: Cell, scale = 1): void {
    for (const effect of catalog.get(id)?.effects ?? []) {
      if (effect.periods.includes(period)) add(effect.layer, center, effect.radius, effect.delta * scale);
    }
  }
  // Task 016: big items (parks, school, stage, monuments) radiate from their centre, not their corner.
  for (const item of state.items) {
    const size = catalog.get(item.itemId)?.size ?? { width: 1, height: 1 };
    catalogEffects(item.itemId, { x: item.cell.x + (size.width - 1) / 2, y: item.cell.y + (size.height - 1) / 2 });
  }
  for (const road of state.roads) {
    catalogEffects(road.type, road.cell);
    if (!traffic) add('traffic', road.cell, 0, ROAD_TRAFFIC[road.type]);
    else {
      const intensity = traffic.values[road.cell.y * width + road.cell.x] ?? 0;
      add('noise', road.cell, 2, 0.4 * intensity * (period === 'nit' || period === 'matinada' ? 1.5 : 1));
    }
    if (road.bikeLane) catalogEffects('bike_lane', road.cell);
  }
  for (const building of state.buildings) {
    // Inhabited buildings light the street at night and add life by day; empty ones do not.
    if (building.zone === 'residential') { if (building.residents > 0) catalogEffects('residential', building.cell); }
    else catalogEffects(building.zone, building.cell, building.occupancy);
  }
  for (const active of state.activePolicies) {
    const policy = config.policies.find(policy => policy.id === active.id);
    if (!policy || !policyApplies(policy, state, period)) continue;
    for (const effect of policy.effects.layers) {
      if (!effect.periods.includes(period)) continue;
      const values = grid[effect.layer];
      // A policy is a uniform modifier over its scope, not overlapping point emitters.
      if (active.scope.kind === 'city') {
        for (let i = 0; i < values.length; i++) values[i] += effect.delta;
      } else {
        const seen = new Set<number>();
        for (const cell of active.scope.cells) {
          if (!inBounds(grid, cell)) continue;
          const index = cell.y * width + cell.x;
          if (!seen.has(index)) values[index] += effect.delta;
          seen.add(index);
        }
      }
    }
  }
  // Task 019: the active festival (and its preparations) around its centre.
  for (const source of festivalLayerSources(state, period, config)) add(source.layer, source.center, source.radius, source.delta);
  for (const resolved of state.resolvedConflicts) {
    for (const effect of resolved.resolution.layerEffects) {
      if (effect.periods.includes(period)) add(effect.layer, effect.center, effect.radius, effect.delta);
    }
  }
  // Clamp once after all sources, so source ordering never changes the result.
  for (const layer of LAYER_IDS) {
    const values = grid[layer];
    for (let i = 0; i < values.length; i++) values[i] = Math.min(100, Math.max(0, values[i]));
  }
  // Observed traffic is authoritative; catalog reductions must not be counted a second time.
  if (traffic) {
    grid.traffic.fill(0);
    for (const road of state.roads) {
      const index = road.cell.y * width + road.cell.x;
      grid.traffic[index] = Math.min(100, Math.max(0, traffic.values[index] ?? 0));
    }
  }
  return grid;
}

function inBounds(grid: LayerGrid, cell: Cell): boolean {
  return Number.isInteger(cell.x) && Number.isInteger(cell.y)
    && cell.x >= 0 && cell.x < grid.width && cell.y >= 0 && cell.y < grid.height;
}

/** Invalid cells are ignored; an empty sample returns zeroes, never NaN. */
export function sampleLayers(grid: LayerGrid, cells: readonly Cell[]): LayerValues {
  const result: LayerValues = { noise: 0, light: 0, activity: 0, cleanliness: 0, accessibility: 0, traffic: 0 };
  let count = 0;
  for (const cell of cells) {
    if (!inBounds(grid, cell)) continue;
    count++;
    for (const layer of LAYER_IDS) result[layer] += grid[layer][cell.y * grid.width + cell.x];
  }
  if (count) for (const layer of LAYER_IDS) result[layer] /= count;
  return result;
}
