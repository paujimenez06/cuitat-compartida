import { COLECTIVOS, type Cell, type ColectivoScores, type GameState, type MapData, type PolicyScope } from '../core/contracts';
import { activatePolicy, buyItem, buyRoad, removeItem } from './economy';
import { computeTargets } from './satisfaction';
import { defaultConfig, type EngineConfig } from './state';

export type ForecastAction = { kind: 'placeItem'; itemId: string; cell: Cell }
  | { kind: 'removeItem'; uid: string }
  | { kind: 'drawRoad'; itemId: string; cells: Cell[] }
  | { kind: 'activatePolicy'; id: string; scope?: PolicyScope };
export interface BuildForecast { valid: boolean; byGroup: ColectivoScores; byProtagonist: Record<string, number> }

export function forecastBuild(map: MapData, state: GameState, action: ForecastAction, config: EngineConfig = defaultConfig): BuildForecast {
  const before = computeTargets(map, state, state.time.period, config);
  const copy = structuredClone(state);
  let valid: boolean;
  switch (action.kind) {
    case 'placeItem': valid = buyItem(copy, action.itemId, action.cell, config) !== null; break;
    case 'removeItem': valid = removeItem(copy, action.uid, config); break;
    case 'drawRoad': valid = buyRoad(copy, action.itemId, action.cells, config) !== null; break;
    case 'activatePolicy': valid = activatePolicy(copy, action.id, action.scope, config) !== null; break;
  }
  const after = valid ? computeTargets(map, copy, copy.time.period, config) : before;
  return { valid, byGroup: Object.fromEntries(COLECTIVOS.map(id => [id, after.byGroup[id] - before.byGroup[id]])) as ColectivoScores,
    byProtagonist: Object.fromEntries(state.protagonists.map(person => [person.id, after.byProtagonist[person.id] - before.byProtagonist[person.id]])) };
}
