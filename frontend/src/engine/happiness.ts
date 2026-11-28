import { COLECTIVOS, type CityIndicators, type GameState, type HappinessSnapshot, type MapData } from '../core/contracts';
import { getEconomy, type EconomyOptions } from './economy';
import { sampleLayers } from './layers';
import { populationByGroup } from './population';
import { clamp, createSatisfactionEvaluator, needsFromLayers, smooth, type SatisfactionTargets } from './satisfaction';
import { defaultConfig, type EngineConfig } from './state';

export function computeHappiness(targets: SatisfactionTargets, config: EngineConfig = defaultConfig): HappinessSnapshot {
  let people = 0;
  let sum = 0;
  for (const id of COLECTIVOS) {
    people += targets.groupPeople[id];
    sum += targets.byGroup[id] * targets.groupPeople[id];
  }
  for (const value of Object.values(targets.byProtagonist)) {
    people += config.balance.happiness.protagonistWeight;
    sum += value * config.balance.happiness.protagonistWeight;
  }
  return { general: people > 0 ? sum / people : 50,
    byGroup: { ...targets.byGroup }, byProtagonist: { ...targets.byProtagonist } };
}

/** Task 036: the indicators that need the layers (two satisfaction evaluators). Expensive: cached by the Engine. */
export type LayerIndicators = Pick<CityIndicators, 'perceivedSafety' | 'noise' | 'cleanliness' | 'mobility' | 'publicSpaceUse' | 'activity'>;

export function computeLayerIndicators(map: MapData, state: GameState, config: EngineConfig = defaultConfig): LayerIndicators {
  const current = createSatisfactionEvaluator(map, state, state.time.period, config);
  const night = state.time.period === 'nit' ? current : createSatisfactionEvaluator(map, state, 'nit', config);
  // Shares sum to each residential population; occupied merchants use their shop as their home.
  const homes = Object.values(populationByGroup(state)).flat();
  homes.push(...state.protagonists.map(person => ({ cell: person.home, people: 1 })));
  const people = homes.reduce((sum, home) => sum + home.people, 0);
  const mean = (read: (home: typeof homes[number]) => number) => people > 0
    ? homes.reduce((sum, home) => sum + read(home) * home.people, 0) / people : 0;
  const publicCells = map.tiles.flatMap((tile, index) => tile === 'park' ? [{ x: index % map.width, y: Math.floor(index / map.width) }] : []);
  publicCells.push(...state.roads.filter(road => road.type === 'vianants').map(road => road.cell));
  const streets = state.roads.map(road => road.cell);
  const uniquePublic = [...new Map(publicCells.map(cell => [`${cell.x},${cell.y}`, cell])).values()];
  return {
    perceivedSafety: clamp(mean(home => needsFromLayers(night.sampler.home(home.cell), 'nit').safety)),
    noise: clamp(mean(home => current.sampler.home(home.cell).noise)),
    cleanliness: clamp(mean(home => current.sampler.home(home.cell).cleanliness)),
    mobility: clamp(mean(home => current.at(home.cell).mobility)),
    publicSpaceUse: sampleLayers(current.grid, uniquePublic.length ? uniquePublic : streets).activity,
    activity: sampleLayers(current.grid, streets).activity,
  };
}

/** Task 036: the cheap indicators (happiness, conflicts, money), recomputed every frame, merged with the layer ones. */
export function combineIndicators(layers: LayerIndicators, state: GameState, config: EngineConfig = defaultConfig,
  options: EconomyOptions = {}): CityIndicators {
  const economy = getEconomy(state, config, options);
  return {
    coexistence: clamp(state.happiness.general - 5 * state.activeConflicts.length - 10 * state.protests.length),
    perceivedSafety: layers.perceivedSafety,
    noise: layers.noise,
    cleanliness: layers.cleanliness,
    mobility: layers.mobility,
    inclusion: clamp(Math.min(...COLECTIVOS.map(id => state.happiness.byGroup[id]))),
    publicSpaceUse: layers.publicSpaceUse,
    activity: layers.activity,
    cost: clamp(100 * Math.min(1, economy.maintenance / Math.max(economy.income, 0.01))),
  };
}

export function computeIndicators(map: MapData, state: GameState, config: EngineConfig = defaultConfig,
  options: EconomyOptions = {}): CityIndicators {
  return combineIndicators(computeLayerIndicators(map, state, config), state, config, options);
}

export function applyHappiness(state: GameState, targets: SatisfactionTargets, dt: number,
  config: EngineConfig = defaultConfig, immediate = false): void {
  const target = computeHappiness(targets, config);
  const move = (current: number, next: number) => immediate ? next : smooth(current, next, dt, config.balance.happiness.smoothingGameSeconds);
  state.happiness.general = move(state.happiness.general, target.general);
  for (const id of COLECTIVOS) state.happiness.byGroup[id] = move(state.happiness.byGroup[id], target.byGroup[id]);
  const byProtagonist: Record<string, number> = {};
  for (const person of state.protagonists) {
    person.satisfaction = move(state.happiness.byProtagonist[person.id] ?? person.satisfaction, target.byProtagonist[person.id]);
    byProtagonist[person.id] = person.satisfaction;
  }
  state.happiness.byProtagonist = byProtagonist;
  for (const building of state.buildings) {
    if (building.zone === 'residential') building.satisfaction = move(building.satisfaction, targets.buildings[building.uid]);
  }
}

export function recordHappinessDay(state: GameState): void {
  if (!state.happinessHistory.some(entry => entry.day === state.time.day)) {
    state.happinessHistory.push({ day: state.time.day, happiness: structuredClone(state.happiness) });
  }
}
