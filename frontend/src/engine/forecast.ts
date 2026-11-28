import { COLECTIVOS, type Cell, type ColectivoScores, type Franja, type GameState, type MapData, type PolicyScope } from '../core/contracts';
import { activatePolicy, buyItem, buyRoad, removeItem } from './economy';
import { computeTargets } from './satisfaction';
import { defaultConfig, type EngineConfig } from './state';

export type ForecastAction = { kind: 'placeItem'; itemId: string; cell: Cell }
  | { kind: 'removeItem'; uid: string }
  | { kind: 'drawRoad'; itemId: string; cells: Cell[] }
  | { kind: 'activatePolicy'; id: string; scope?: PolicyScope };
export interface BuildForecast {
  valid: boolean; byGroup: ColectivoScores; byProtagonist: Record<string, number>;
  /** Task 014: change of each home's satisfaction (strongest moment of the day) and that moment. */
  buildings?: Record<string, number>;
  period?: Franja;
}

/** Applies the action to a copy of the state (money and catalog checks included); null if it is not possible. */
export function simulateAction(state: GameState, action: ForecastAction, config: EngineConfig = defaultConfig): GameState | null {
  const copy = structuredClone(state);
  let valid: boolean;
  switch (action.kind) {
    case 'placeItem': valid = buyItem(copy, action.itemId, action.cell, config) !== null; break;
    case 'removeItem': valid = removeItem(copy, action.uid, config); break;
    case 'drawRoad': valid = buyRoad(copy, action.itemId, action.cells, config) !== null; break;
    case 'activatePolicy': valid = activatePolicy(copy, action.id, action.scope, config) !== null; break;
  }
  return valid ? copy : null;
}

/**
 * Expected change per group and protagonist at the moment of the day that affects them most:
 * a terrace is calm in the morning but noisy in the afternoon and at night, and each neighbour
 * lives it when they are there (GDD 9.4). The sign of that moment is kept.
 */
export function forecastBuild(map: MapData, state: GameState, action: ForecastAction, config: EngineConfig = defaultConfig): BuildForecast {
  const copy = simulateAction(state, action, config);
  const valid = copy !== null;
  const byGroup = Object.fromEntries(COLECTIVOS.map(id => [id, 0])) as ColectivoScores;
  const byProtagonist: Record<string, number> = Object.fromEntries(state.protagonists.map(person => [person.id, 0]));
  if (!copy) return { valid, byGroup, byProtagonist };
  return { valid, ...compareStates(map, state, copy, config, byGroup, byProtagonist) };
}

/** Strongest change per group, protagonist and home over the day, between two states (task 014 adds homes). */
export function compareStates(map: MapData, state: GameState, copy: GameState, config: EngineConfig = defaultConfig,
  byGroup = Object.fromEntries(COLECTIVOS.map(id => [id, 0])) as ColectivoScores,
  byProtagonist: Record<string, number> = Object.fromEntries(state.protagonists.map(person => [person.id, 0]))) {
  const buildings: Record<string, number> = {};
  let period: Franja = state.time.period, best = -1;
  const strongest = (current: number, next: number): number => Math.abs(next) > Math.abs(current) ? next : current;
  for (const moment of config.balance.time.periods) {
    const before = computeTargets(map, state, moment, config);
    const after = computeTargets(map, copy, moment, config);
    for (const id of COLECTIVOS) byGroup[id] = strongest(byGroup[id], after.byGroup[id] - before.byGroup[id]);
    for (const person of state.protagonists) {
      byProtagonist[person.id] = strongest(byProtagonist[person.id], after.byProtagonist[person.id] - before.byProtagonist[person.id]);
    }
    let total = 0;
    for (const [uid, value] of Object.entries(after.buildings)) {
      const delta = value - (before.buildings[uid] ?? value);
      buildings[uid] = strongest(buildings[uid] ?? 0, delta);
      total += Math.abs(delta);
    }
    if (total > best) { best = total; period = moment; }
  }
  return { byGroup, byProtagonist, buildings, period };
}
