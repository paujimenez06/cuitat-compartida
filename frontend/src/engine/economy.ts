import type { Side, ActivePolicy, Cell, DecisionRecord, Franja, GameState, PlacedItem, Policy, PolicyScope, Road, ZoneType } from '../core/contracts';
import { defaultConfig, type EngineConfig } from './state';
import { commerceMultiplier, festivalStatus } from './calendar';

export interface EconomyOptions { eventActive?: boolean; busLineCount?: number }
export interface EconomyBreakdown { income: number; maintenance: number; net: number }

export function policyApplies(policy: Policy, state: GameState, period: Franja = state.time.period): boolean {
  return policy.weekdays.includes(state.time.dayOfWeek) && policy.periods.includes(period);
}

export function getEconomy(state: GameState, config: EngineConfig = defaultConfig, options: EconomyOptions = {}): EconomyBreakdown {
  const periods = config.balance.time.periods;
  const currentPeriod = periods.indexOf(state.time.period);
  const incomeModifiers = state.incomeModifiers ?? (state.incomeModifiers = []);
  const activeIncomeModifiers = incomeModifiers.filter(modifier => {
    const endPeriod = periods.indexOf(modifier.untilPeriod);
    return Number.isFinite(modifier.ratio) && modifier.ratio >= 0 && endPeriod >= 0
      && (modifier.untilDay > state.time.day || (modifier.untilDay === state.time.day && endPeriod > currentPeriod));
  });
  // Mutate the shared array: Engine also calculates rates through shallow average-state snapshots.
  incomeModifiers.splice(0, incomeModifiers.length, ...activeIncomeModifiers);
  const rates = config.balance.economy;
  // Task 020: each zone pays its tax rate (default 10 % = the original rates); richer households pay more.
  const land = config.balance.land;
  const taxes = { residential: land.taxes.default, commercial: land.taxes.default, work: land.taxes.default, ...(state.taxes ?? {}) };
  const ratio = (zone: keyof typeof taxes) => 1 + (taxes[zone] / land.taxes.default - 1) * land.taxes.incomeElasticity;
  let gross = 0;
  // Task 019: during a festival shops sell more and event-only items (stage) earn money.
  const commerce = commerceMultiplier(state, config);
  const eventActive = options.eventActive || festivalStatus(state, config).active !== null;
  const residents = state.buildings.reduce((sum, building) => sum + building.residents, 0);
  let maintenance = state.roads.length * rates.roadMaintenancePerCellPerSecond
    + (options.busLineCount ?? 0) * rates.busLineMaintenancePerSecond
    // A bigger city needs more municipal services: the cost grows with every resident beyond the village.
    + Math.max(0, residents - rates.cityServicesFreeResidents) * rates.cityServicesPerResidentPerSecond;
  for (const building of state.buildings) {
    if (building.zone === 'residential' || building.zone === 'commercial')
      gross += building.residents * rates.residentTaxPerSecond * ratio('residential') * land.wealthTax[building.wealth ?? 'mitjana'];
    if (building.zone === 'commercial') gross += rates.commercialTaxPerSecond * building.occupancy * ratio('commercial') * commerce;
    if (building.zone === 'work') gross += land.taxes.workTaxPerJobPerSecond * building.jobs * building.occupancy * ratio('work')
      * (building.density === 1 ? land.wages.workshop : land.wages.office);
  }
  for (const placed of state.items) {
    const item = config.catalog.find(item => item.id === placed.itemId);
    if (!item) continue;
    maintenance += item.maintenancePerSecond;
    if (!item.incomeDuringEventsOnly || eventActive) gross += item.incomePerSecond;
  }
  for (const active of state.activePolicies) {
    const policy = config.policies.find(policy => policy.id === active.id);
    if (!policy || !policyApplies(policy, state)) continue;
    maintenance += policy.costPerMinute / 60;
    gross += policy.incomePerMinute / 60;
  }
  const income = gross * (rates.happinessMultiplierBase + state.happiness.general / rates.happinessMultiplierDivisor)
    * activeIncomeModifiers.reduce((ratio, modifier) => ratio * modifier.ratio, 1);
  return { income, maintenance, net: income - maintenance };
}

function uniqueId(state: GameState, prefix: string): string {
  const used = new Set([...state.items.map(item => item.uid), ...state.decisions.map(record => record.id)]);
  let suffix = state.decisions.length + 1;
  while (used.has(`${prefix}-${suffix}`)) suffix++;
  return `${prefix}-${suffix}`;
}

function record(state: GameState, kind: string, summary: string): void {
  const decision: DecisionRecord = { id: uniqueId(state, 'decision'), day: state.time.day, kind, summary, impacts: [] };
  state.decisions.push(decision);
}

/** Only financial/catalog validation. The caller owns grid and unlock validation. */
export function buyRoad(state: GameState, itemId: string, cells: readonly Cell[], config: EngineConfig = defaultConfig, bridgeCells: readonly Cell[] = []): Road[] | null {
  const item = config.catalog.find(item => item.id === itemId && item.roadType !== null);
  if (!item) return null;
  // Charge only for new cells: dragging across existing streets (or repeating a cell) must not duplicate roads.
  const taken = new Set(state.roads.map(road => `${road.cell.x},${road.cell.y}`));
  const fresh: Cell[] = [];
  for (const cell of cells) {
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) continue;
    taken.add(key);
    fresh.push(cell);
  }
  const bridges = new Set(bridgeCells.map(cell => `${cell.x},${cell.y}`));
  const bridge = config.catalog.find(entry => entry.id === 'bridge');
  if (fresh.some(cell => bridges.has(`${cell.x},${cell.y}`)) && !bridge) return null;
  const cost = fresh.reduce((sum, cell) => sum +
    (bridges.has(`${cell.x},${cell.y}`) ? bridge!.cost : item.cost), 0);
  if (!fresh.length || state.money < cost) return null;
  const roads: Road[] = fresh.map(cell => ({ cell: { ...cell }, type: item.roadType!, bikeLane: item.bikeLane }));
  state.money -= cost;
  state.roads.push(...roads);
  record(state, 'buyRoad', `Construcció: ${item.name} (${fresh.length})`);
  return roads;
}

/** `side`: sidewalk items only (task 012); the caller validates the spot with grid.sidewalkSpot. */
export function buyItem(state: GameState, itemId: string, cell: Cell, config: EngineConfig = defaultConfig, side?: Side): PlacedItem | null {
  const item = config.catalog.find(item => item.id === itemId);
  if (!item || item.roadType || item.zoneType || item.bikeLane || state.money < item.cost) return null;
  const placed: PlacedItem = { uid: uniqueId(state, 'item'), itemId, cell: { ...cell }, ...(side ? { side } : {}) };
  state.money -= item.cost;
  state.items.push(placed);
  record(state, 'buyItem', `Construcció: ${item.name}`);
  return placed;
}

export function removeItem(state: GameState, uid: string, config: EngineConfig = defaultConfig): boolean {
  const index = state.items.findIndex(item => item.uid === uid);
  if (index < 0) return false;
  const item = config.catalog.find(item => item.id === state.items[index].itemId);
  if (!item) return false;
  state.items.splice(index, 1);
  state.money += item.cost * config.balance.economy.refundRatio;
  record(state, 'removeItem', `Retirada: ${item.name}`);
  return true;
}

export function activatePolicy(state: GameState, id: string, scope: PolicyScope = { kind: 'city' }, config: EngineConfig = defaultConfig): ActivePolicy | null {
  const policy = config.policies.find(policy => policy.id === id);
  // There is no activation fee in the contract; require one minute's funding without charging it twice.
  if (!policy || state.activePolicies.some(active => active.id === id) || state.money < policy.costPerMinute) return null;
  const active = { id, scope: structuredClone(scope) };
  state.activePolicies.push(active);
  record(state, 'activatePolicy', `Política activada: ${policy.name}`);
  return active;
}

export function deactivatePolicy(state: GameState, id: string, config: EngineConfig = defaultConfig): boolean {
  const index = state.activePolicies.findIndex(active => active.id === id);
  const policy = config.policies.find(policy => policy.id === id);
  if (index < 0 || !policy) return false;
  state.activePolicies.splice(index, 1);
  record(state, 'deactivatePolicy', `Política desactivada: ${policy.name}`);
  return true;
}

/** Task 020: set the tax rate (%) of each zone, clamped to the balance bounds. */
export function setTaxes(state: GameState, taxes: Partial<Record<ZoneType, number>>, config: EngineConfig = defaultConfig): Record<ZoneType, number> {
  const bounds = config.balance.land.taxes;
  const current = { residential: bounds.default, commercial: bounds.default, work: bounds.default, ...(state.taxes ?? {}) };
  for (const zone of ['residential', 'commercial', 'work'] as const) {
    const value = taxes[zone];
    if (value !== undefined && Number.isFinite(value)) current[zone] = Math.round(Math.min(bounds.max, Math.max(bounds.min, value)));
  }
  const changed = JSON.stringify(current) !== JSON.stringify(state.taxes ?? null);
  state.taxes = current;
  if (changed) record(state, 'setTaxes', `Impostos: residencial ${current.residential} %, comercial ${current.commercial} %, treball ${current.work} %`);
  return current;
}
