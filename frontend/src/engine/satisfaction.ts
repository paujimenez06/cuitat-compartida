import { colectivos } from '../config';
import { COLECTIVOS, type Cell, type ColectivoScores, type Franja, type GameState,
  type LayerValues, type MapData, type NeedId, type NeedWeights, type Protagonist } from '../core/contracts';
import { computeLayers, LAYER_IDS, sampleLayers, type LayerGrid } from './layers';
import { populationByGroup, RESIDENT_SHARES, type GroupPopulation } from './population';
import { defaultConfig, type EngineConfig } from './state';
import { festivalGroupDeltas } from './calendar';

export const NEED_IDS: readonly NeedId[] = ['quiet', 'safety', 'activity', 'accessibility', 'cleanliness', 'mobility'];
export const clamp = (value: number, min = 0, max = 100): number => Math.min(max, Math.max(min, value));
export function needsFromLayers(values: LayerValues, period: Franja): NeedWeights {
  const night = period === 'nit' || period === 'matinada';
  return {
    quiet: clamp(100 - values.noise * (night ? 1.5 : 1)),
    safety: night ? clamp(0.7 * values.light + 0.3 * Math.min(values.activity, 60) / 0.6) : 70,
    activity: clamp(values.activity), cleanliness: clamp(values.cleanliness),
    accessibility: clamp(values.accessibility), mobility: clamp(100 - 0.5 * values.traffic),
  };
}
export function weightedSatisfaction(needs: NeedWeights, weights: NeedWeights): number {
  const total = NEED_IDS.reduce((sum, id) => sum + weights[id], 0);
  return total > 0 ? clamp(NEED_IDS.reduce((sum, id) => sum + weights[id] * needs[id], 0) / total) : 50;
}
export function protagonistModifier(person: Protagonist, config: EngineConfig = defaultConfig): number {
  return clamp(person.aiModifier + person.memory.reduce((sum, entry) => sum + entry.modifier, 0),
    config.balance.ai.minimumModifier, config.balance.ai.maximumModifier);
}
export function smooth(current: number, target: number, dt: number,
  duration = defaultConfig.balance.happiness.smoothingGameSeconds): number {
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Invalid smoothing duration');
  return dt === 0 ? current : duration <= 0 ? target : target + (current - target) * Math.exp(-dt / duration);
}

/** Row-prefix sampling keeps disk averages cheap without changing sampleLayers semantics. */
export function createLayerSampler(map: MapData, grid: LayerGrid) {
  const stride = map.width + 1;
  const prefix = {} as Record<keyof LayerValues, Float64Array>;
  for (const layer of LAYER_IDS) {
    const sums = prefix[layer] = new Float64Array(stride * map.height);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) sums[y * stride + x + 1] = sums[y * stride + x] + grid[layer][y * map.width + x];
    }
  }
  const districtByCell = new Map<number, LayerValues>();
  for (const district of map.districts) {
    const values = sampleLayers(grid, district.cells);
    for (const cell of district.cells) {
      const index = cell.y * map.width + cell.x;
      if (!districtByCell.has(index)) districtByCell.set(index, values);
    }
  }
  const cache = new Map<string, LayerValues>();
  function disk(cell: Cell, radius: number): LayerValues {
    const key = `${cell.x},${cell.y},${radius}`;
    const previous = cache.get(key);
    if (previous) return previous;
    const values: LayerValues = { noise: 0, light: 0, activity: 0, cleanliness: 0, accessibility: 0, traffic: 0 };
    let count = 0;
    for (let y = Math.max(0, Math.ceil(cell.y - radius)); y <= Math.min(map.height - 1, Math.floor(cell.y + radius)); y++) {
      const span = Math.sqrt(Math.max(0, radius * radius - (y - cell.y) ** 2));
      const left = Math.max(0, Math.ceil(cell.x - span));
      const right = Math.min(map.width - 1, Math.floor(cell.x + span));
      if (right < left) continue;
      count += right - left + 1;
      for (const layer of LAYER_IDS) values[layer] += prefix[layer][y * stride + right + 1] - prefix[layer][y * stride + left];
    }
    if (count) for (const layer of LAYER_IDS) values[layer] /= count;
    cache.set(key, values);
    return values;
  }
  return {
    disk,
    home: (cell: Cell) => disk(cell, 2),
    route: (cell: Cell) => districtByCell.get(cell.y * map.width + cell.x) ?? disk(cell, 6),
  };
}

export function createSatisfactionEvaluator(map: MapData, state: GameState, period: Franja,
  config: EngineConfig = defaultConfig, suppliedGrid?: LayerGrid) {
  const grid = suppliedGrid ?? computeLayers(map, state, period, config);
  const sampler = createLayerSampler(map, grid);
  const cache = new Map<string, NeedWeights>();
  return {
    grid, sampler,
    at(cell: Cell): NeedWeights {
      const key = `${cell.x},${cell.y}`;
      const previous = cache.get(key);
      if (previous) return previous;
      const home = needsFromLayers(sampler.home(cell), period);
      const route = needsFromLayers(sampler.route(cell), period);
      const { homeWeight, routeWeight } = config.balance.happiness;
      const total = homeWeight + routeWeight;
      const needs = Object.fromEntries(NEED_IDS.map(id => [id,
        total > 0 ? (home[id] * homeWeight + route[id] * routeWeight) / total : home[id],
      ])) as NeedWeights;
      cache.set(key, needs);
      return needs;
    },
  };
}

/**
 * GDD 10.3 for a protagonist living at `home`: home (homeWeight) + the place their routine
 * takes them in this period (routeWeight, radius 1). `dones_nit` profiles always use the night.
 */
export function protagonistNeeds(evaluator: ReturnType<typeof createSatisfactionEvaluator>, person: Protagonist,
  home: Cell, period: Franja, config: EngineConfig = defaultConfig): NeedWeights {
  const personPeriod: Franja = person.groupIds.includes('dones_nit') ? 'nit' : period;
  const destination = person.routine.find(entry => entry.period === personPeriod)?.cell;
  if (!destination) return evaluator.at(home);
  const atHome = needsFromLayers(evaluator.sampler.home(home), personPeriod);
  const away = needsFromLayers(evaluator.sampler.disk(destination, 1), personPeriod);
  const { homeWeight, routeWeight } = config.balance.happiness;
  const total = homeWeight + routeWeight;
  return Object.fromEntries(NEED_IDS.map(id => [id,
    total > 0 ? (atHome[id] * homeWeight + away[id] * routeWeight) / total : atHome[id]])) as NeedWeights;
}

export interface SatisfactionTargets {
  byGroup: ColectivoScores;
  byProtagonist: Record<string, number>;
  needsByProtagonist: Record<string, NeedWeights>;
  buildings: Record<string, number>;
  groupPeople: ColectivoScores;
  population: GroupPopulation;
}

export function computeTargets(map: MapData, state: GameState, period: Franja = state.time.period,
  config: EngineConfig = defaultConfig): SatisfactionTargets {
  const current = createSatisfactionEvaluator(map, state, period, config);
  const night = period === 'nit' ? current : createSatisfactionEvaluator(map, state, 'nit', config);
  const population = populationByGroup(state);
  const byGroup = {} as ColectivoScores;
  const groupPeople = {} as ColectivoScores;
  const profiles = config.colectivos ?? colectivos;
  const festival = festivalGroupDeltas(state, config);
  // Final balance: taxes above the default cost satisfaction to whoever pays them (and below it, they please).
  const taxRules = config.balance.land.taxes;
  const taxPain = (rate: number | undefined) => -((rate ?? taxRules.default) - taxRules.default) * taxRules.happinessPerPoint;
  for (const id of COLECTIVOS) {
    const profile = profiles.find(group => group.id === id);
    if (!profile) throw new Error(`Unknown group: ${id}`);
    const evaluator = id === 'dones_nit' ? night : current;
    groupPeople[id] = population[id].reduce((sum, site) => sum + site.people, 0);
    byGroup[id] = groupPeople[id] > 0 ? population[id].reduce((sum, site) =>
      sum + weightedSatisfaction(evaluator.at(site.cell), profile.weights) * site.people, 0) / groupPeople[id] : 50;
    byGroup[id] = clamp(byGroup[id] + (state.groupModifiers?.[id] ?? 0) + (festival[id] ?? 0)
      + taxPain(id === 'comerciants' ? state.taxes?.commercial : state.taxes?.residential));
  }
  const byProtagonist: Record<string, number> = {};
  const needsByProtagonist: Record<string, NeedWeights> = {};
  for (const person of state.protagonists) {
    const evaluator = person.groupIds.includes('dones_nit') ? night : current;
    const needs = needsByProtagonist[person.id] = protagonistNeeds(evaluator, person, person.home, period, config);
    byProtagonist[person.id] = clamp(weightedSatisfaction(needs, person.needs) + protagonistModifier(person, config));
  }
  const buildings: Record<string, number> = {};
  for (const building of state.buildings) {
    if (building.zone !== 'residential') continue;
    buildings[building.uid] = COLECTIVOS.reduce((sum, id) => {
      const profile = profiles.find(group => group.id === id)!;
      return sum + RESIDENT_SHARES[id] * weightedSatisfaction((id === 'dones_nit' ? night : current).at(building.cell), profile.weights);
    }, 0);
  }
  return { byGroup, byProtagonist, needsByProtagonist, buildings, groupPeople, population };
}
