import * as defaults from '../config';
import { COLECTIVOS, type BalanceConfig, type CatalogItem, type GameState, type MapData,
  type ColectivoProfile, type FestivalEvent, type Policy, type Protagonist } from '../core/contracts';

export interface EngineConfig {
  balance: BalanceConfig;
  catalog: readonly CatalogItem[];
  policies: readonly Policy[];
  protagonists: readonly Protagonist[];
  colectivos?: readonly ColectivoProfile[];
  /** Task 019: festivals; defaults to config/events.json. */
  events?: readonly FestivalEvent[];
  randomSeed?: number;
}

export const defaultConfig: EngineConfig = defaults;

export function createGame(map: MapData, config: EngineConfig = defaultConfig): GameState {
  const protagonists = structuredClone(config.protagonists.filter(person => person.unlockMilestone === 'poble'));
  const general = protagonists.length
    ? protagonists.reduce((sum, person) => sum + person.satisfaction, 0) / protagonists.length : 60;
  const byGroup = Object.fromEntries(COLECTIVOS.map(id => {
    const members = protagonists.filter(person => person.groupIds.includes(id));
    return [id, members.length ? members.reduce((sum, person) => sum + person.satisfaction, 0) / members.length : general];
  })) as GameState['happiness']['byGroup'];
  return {
    version: 1,
    time: { day: 0, dayOfWeek: 0, dayProgress: 0, period: config.balance.time.periods[0], speed: 1 },
    money: config.balance.economy.initialMoney,
    roads: structuredClone(map.initialRoads), busLines: [], items: structuredClone(map.initialItems),
    buildings: structuredClone(map.initialBuildings), zones: [], activePolicies: [], protagonists,
    happiness: { general, byGroup, byProtagonist: Object.fromEntries(protagonists.map(p => [p.id, p.satisfaction])) },
    groupModifiers: {}, incomeModifiers: [],
    activeConflicts: [], resolvedConflicts: [], incidents: [], petitions: [], protests: [], decisions: [],
    randomSeed: config.randomSeed ?? 1, milestone: 'poble',
    indicators: { coexistence: general, perceivedSafety: 50, noise: 0, cleanliness: 50,
      mobility: 50, inclusion: general, publicSpaceUse: 0, activity: 0, cost: 0 },
    happinessHistory: [],
    taxes: { residential: config.balance.land.taxes.default, commercial: config.balance.land.taxes.default, work: config.balance.land.taxes.default },
    displacements: [],
    preparations: [],
  };
}
