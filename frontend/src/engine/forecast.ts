import { COLECTIVOS, type Cell, type ColectivoScores, type GameState, type MapData, type PolicyScope } from '../core/contracts';
import { activatePolicy, buyItem, buyRoad, removeItem } from './economy';
import { computeTargets } from './satisfaction';
import { defaultConfig, type EngineConfig } from './state';

export type ForecastAction = { kind: 'placeItem'; itemId: string; cell: Cell }
  | { kind: 'removeItem'; uid: string }
  | { kind: 'drawRoad'; itemId: string; cells: Cell[] }
  | { kind: 'activatePolicy'; id: string; scope?: PolicyScope };
export interface BuildForecast { valid: boolean; byGroup: ColectivoScores; byProtagonist: Record<string, number> }

/**
 * Expected change per group and protagonist at the moment of the day that affects them most:
 * a terrace is calm in the morning but noisy in the afternoon and at night, and each neighbour
 * lives it when they are there (GDD 9.4). The sign of that moment is kept.
 */
export function forecastBuild(map: MapData, state: GameState, action: ForecastAction, config: EngineConfig = defaultConfig): BuildForecast {
  const copy = structuredClone(state);
  let valid: boolean;
  switch (action.kind) {
    case 'placeItem': valid = buyItem(copy, action.itemId, action.cell, config) !== null; break;
    case 'removeItem': valid = removeItem(copy, action.uid, config); break;
    case 'drawRoad': valid = buyRoad(copy, action.itemId, action.cells, config) !== null; break;
    case 'activatePolicy': valid = activatePolicy(copy, action.id, action.scope, config) !== null; break;
  }
  const byGroup = Object.fromEntries(COLECTIVOS.map(id => [id, 0])) as ColectivoScores;
  const byProtagonist: Record<string, number> = Object.fromEntries(state.protagonists.map(person => [person.id, 0]));
  if (!valid) return { valid, byGroup, byProtagonist };
  const strongest = (current: number, next: number): number => Math.abs(next) > Math.abs(current) ? next : current;
  for (const period of config.balance.time.periods) {
    const before = computeTargets(map, state, period, config);
    const after = computeTargets(map, copy, period, config);
    for (const id of COLECTIVOS) byGroup[id] = strongest(byGroup[id], after.byGroup[id] - before.byGroup[id]);
    for (const person of state.protagonists) {
      byProtagonist[person.id] = strongest(byProtagonist[person.id], after.byProtagonist[person.id] - before.byProtagonist[person.id]);
    }
  }
  return { valid, byGroup, byProtagonist };
}
