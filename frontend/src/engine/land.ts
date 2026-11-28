import type { Building, Cell, GameState, LandBalance, MapData, Wealth, ZoneType } from '../core/contracts';
import { policyApplies } from './economy';
import { computeLayers, type LayerGrid } from './layers';
import { defaultConfig, type EngineConfig } from './state';

/** Task 020: land value, rent, wages, household wealth and taxes. Pure functions over the game state. */

export const WEALTH_LEVELS: readonly Wealth[] = ['baixa', 'mitjana', 'alta'];
const PARK_ITEMS = new Set(['small_park', 'playground', 'dog_park', 'fountain']);
const NOT_A_SERVICE = new Set(['terrace', 'event_stage', ...PARK_ITEMS]);

export interface LandGrid { width: number; height: number; values: Float32Array }

const clamp = (value: number, min = 0, max = 100): number => Math.min(max, Math.max(min, value));
const index = (grid: { width: number }, cell: Cell): number => cell.y * grid.width + cell.x;
const inside = (grid: { width: number; height: number }, cell: Cell): boolean =>
  cell.x >= 0 && cell.y >= 0 && cell.x < grid.width && cell.y < grid.height;

export function taxesOf(state: GameState, config: EngineConfig = defaultConfig): Record<ZoneType, number> {
  const fallback = config.balance.land.taxes.default;
  return { residential: fallback, commercial: fallback, work: fallback, ...(state.taxes ?? {}) };
}

/** Land value 0–100 per cell: parks, services, bus, centre, river and monuments add; noise, traffic and dirt subtract. */
export function computeLandValue(map: MapData, state: GameState, config: EngineConfig = defaultConfig,
  layers: LayerGrid = computeLayers(map, state, 'mati', config)): LandGrid {
  const land = config.balance.land;
  const { width, height } = map;
  const values = new Float32Array(width * height).fill(land.base);
  const add = (center: { x: number; y: number }, source: { bonus: number; radius: number }): void => {
    const r = source.radius;
    for (let y = Math.max(0, Math.ceil(center.y - r)); y <= Math.min(height - 1, Math.floor(center.y + r)); y++)
      for (let x = Math.max(0, Math.ceil(center.x - r)); x <= Math.min(width - 1, Math.floor(center.x + r)); x++) {
        const d = Math.hypot(x - center.x, y - center.y);
        if (d <= r) values[y * width + x] += source.bonus * (r === 0 ? 1 : 1 - d / r);
      }
  };
  // Diminishing returns: many sources of one kind on the same cell are capped at 1.5 × one bonus.
  const capped = (kind: keyof LandBalance['sources'], centers: Array<{ x: number; y: number }>): void => {
    if (!centers.length) return;
    const before = values.slice();
    for (const center of centers) add(center, land.sources[kind]);
    const cap = land.sources[kind].bonus * 1.5;
    for (let i = 0; i < values.length; i++) values[i] = before[i] + Math.min(cap, values[i] - before[i]);
  };
  const catalog = new Map(config.catalog.map(item => [item.id, item]));
  const centerOf = (cell: Cell, size = { width: 1, height: 1 }) => ({ x: cell.x + (size.width - 1) / 2, y: cell.y + (size.height - 1) / 2 });
  const parks: Array<{ x: number; y: number }> = [];
  const water: Array<{ x: number; y: number }> = [];
  map.tiles.forEach((tile, i) => {
    const cell = { x: i % width, y: Math.floor(i / width) };
    // Park tiles are long strips (riverside walk): sample every other cell to keep the cost low.
    if (tile === 'park' && (cell.x + cell.y) % 2 === 0) parks.push(cell);
    if (tile === 'water' && (cell.x + cell.y) % 3 === 0) water.push(cell);
  });
  const services: Array<{ x: number; y: number }> = [];
  const stops: Array<{ x: number; y: number }> = state.busLines.flatMap(line => line.stops);
  for (const placed of state.items) {
    const item = catalog.get(placed.itemId);
    if (!item) continue;
    const center = centerOf(placed.cell, item.size);
    if (PARK_ITEMS.has(item.id)) parks.push(center);
    else if (item.id === 'bus_stop') stops.push(center);
    else if (item.category === 'services' && !NOT_A_SERVICE.has(item.id)) services.push(center);
  }
  capped('park', parks);
  capped('service', services);
  capped('busStop', stops);
  capped('river', water);
  capped('landmark', map.landmarks.map(landmark => centerOf(landmark.cell, landmark.size)));
  const seu = map.landmarks.find(landmark => landmark.id === 'seu_vella');
  if (seu) add(centerOf(seu.cell, seu.size), land.centre);
  for (let i = 0; i < values.length; i++) {
    values[i] -= land.penalties.noise * layers.noise[i] + land.penalties.traffic * layers.traffic[i]
      + land.penalties.dirt * Math.max(0, 50 - layers.cleanliness[i]);
    values[i] = clamp(values[i]);
  }
  return { width, height, values };
}

export function landValueAt(grid: LandGrid, cell: Cell): number {
  return inside(grid, cell) ? grid.values[index(grid, cell)] : 0;
}

function activeEconomy(state: GameState, config: EngineConfig): { rentMultiplier: number; lowIncomeSupport: number } {
  let rentMultiplier = 1, lowIncomeSupport = 0;
  for (const active of state.activePolicies) {
    const policy = config.policies.find(entry => entry.id === active.id);
    if (!policy?.economy || !policyApplies(policy, state)) continue;
    rentMultiplier *= policy.economy.rentMultiplier ?? 1;
    lowIncomeSupport += policy.economy.lowIncomeSupport ?? 0;
  }
  return { rentMultiplier, lowIncomeSupport };
}

/** Wage index of one workplace: shops low, workshops medium, offices high (work density 2–3). */
export function wageOf(building: Building, config: EngineConfig = defaultConfig): number {
  const wages = config.balance.land.wages;
  if (building.zone === 'commercial') return wages.commercial;
  if (building.zone === 'work') return building.density === 1 ? wages.workshop : wages.office;
  return 0;
}

/** City income index: average wage of the filled jobs, scaled by how many workers find a job. */
export function cityIncomeIndex(state: GameState, config: EngineConfig = defaultConfig): number {
  let jobs = 0, wages = 0, residents = 0;
  for (const building of state.buildings) {
    residents += building.residents;
    const filled = building.zone === 'residential' ? 0 : building.jobs * building.occupancy;
    jobs += filled;
    wages += filled * wageOf(building, config);
  }
  const workers = residents * 0.5;
  const employment = workers > 0 ? Math.min(1, jobs / workers) : 1;
  const average = jobs > 0 ? wages / jobs : config.balance.land.wages.workshop;
  return average * (0.85 + 0.15 * employment);
}

export interface BuildingEconomy {
  landValue: number;
  /** Rent index (1 ≈ typical) and the same in €/month. */
  rent: number;
  rentEuros: number;
  /** Household income index for its wealth and the same in €/month. */
  income: number;
  incomeEuros: number;
  wealth: Wealth;
  canPay: boolean;
  schoolNearby: boolean;
}

export function rentIndex(landValue: number, density: number, state: GameState, config: EngineConfig = defaultConfig): number {
  const land = config.balance.land;
  return (land.rentMin + landValue / 100 * land.rentSpan) * (1 + (density - 1) * land.rentPerDensity)
    * activeEconomy(state, config).rentMultiplier;
}

export function householdIncome(wealth: Wealth, cell: Cell, state: GameState, config: EngineConfig = defaultConfig,
  cityIndex = cityIncomeIndex(state, config)): { income: number; schoolNearby: boolean } {
  const land = config.balance.land;
  const schoolNearby = state.items.some(item => item.itemId === 'school'
    && Math.hypot(item.cell.x - cell.x, item.cell.y - cell.y) <= land.schoolRadius);
  const support = wealth === 'baixa' ? activeEconomy(state, config).lowIncomeSupport : 0;
  return { income: cityIndex * land.wealthIncome[wealth] * (schoolNearby ? 1 + land.schoolWageBonus : 1) + support, schoolNearby };
}

/** Wealth a new household brings: the land value attracts it, but it must be able to pay the rent. */
export function wealthForNewHousehold(landValue: number, density: number, cell: Cell, state: GameState,
  config: EngineConfig = defaultConfig, cityIndex = cityIncomeIndex(state, config)): Wealth {
  const rent = rentIndex(landValue, density, state, config);
  const byValue = landValue < 40 ? 0 : landValue < 65 ? 1 : 2;
  for (let level = byValue; level < WEALTH_LEVELS.length; level++) {
    const wealth = WEALTH_LEVELS[level];
    if (householdIncome(wealth, cell, state, config, cityIndex).income >= rent * config.balance.land.affordability) return wealth;
  }
  return 'alta';
}

export function buildingEconomy(building: Building, land: LandGrid, state: GameState, config: EngineConfig = defaultConfig,
  cityIndex = cityIncomeIndex(state, config)): BuildingEconomy {
  const landValue = landValueAt(land, building.cell);
  const rent = rentIndex(landValue, building.density, state, config);
  const wealth = building.wealth ?? wealthForNewHousehold(landValue, building.density, building.cell, state, config, cityIndex);
  const { income, schoolNearby } = building.zone === 'residential'
    ? householdIncome(wealth, building.cell, state, config, cityIndex)
    : { income: wageOf(building, config), schoolNearby: false };
  const euros = config.balance.land.rentEuros;
  return { landValue, rent, rentEuros: Math.round(rent * euros), income, incomeEuros: Math.round(income * euros),
    wealth, canPay: income >= rent * config.balance.land.affordability, schoolNearby };
}

/** Gives a wealth level to residential buildings that have none (new growth, old saves). Returns how many changed. */
export function assignWealth(map: MapData, state: GameState, config: EngineConfig = defaultConfig,
  given?: LandGrid): number {
  const missing = state.buildings.filter(building => building.zone === 'residential' && !building.wealth);
  if (!missing.length) return 0;
  const land = given ?? computeLandValue(map, state, config);
  const cityIndex = cityIncomeIndex(state, config);
  let changed = 0;
  for (const building of missing) {
    building.wealth = wealthForNewHousehold(landValueAt(land, building.cell), building.density, building.cell, state, config, cityIndex);
    changed++;
  }
  return changed;
}

export interface Displacement { building: Building; households: number }

/**
 * Daily rent check: households that cannot pay leave (a share of the residents) and the building
 * moves up one wealth level. The engine records it and lowers the groups that suffer it most.
 */
export function applyRents(map: MapData, state: GameState, config: EngineConfig = defaultConfig,
  land: LandGrid = computeLandValue(map, state, config)): Displacement[] {
  const cityIndex = cityIncomeIndex(state, config);
  const result: Displacement[] = [];
  for (const building of state.buildings) {
    if (building.zone !== 'residential' || building.residents <= 0) continue;
    const economy = buildingEconomy(building, land, state, config, cityIndex);
    building.wealth = economy.wealth;
    if (economy.canPay || economy.wealth === 'alta') continue;
    const households = Math.max(1, Math.round(building.residents * config.balance.land.displacement.shareLeaving));
    building.residents = Math.max(0, building.residents - households);
    building.wealth = WEALTH_LEVELS[WEALTH_LEVELS.indexOf(economy.wealth) + 1];
    result.push({ building, households });
  }
  return result;
}

/** Wealth heatmap: 0 where nobody lives, otherwise 25 / 60 / 95. */
export function wealthGrid(map: MapData, state: GameState): LandGrid {
  const values = new Float32Array(map.width * map.height);
  const score: Record<Wealth, number> = { baixa: 25, mitjana: 60, alta: 95 };
  for (const building of state.buildings)
    if (building.zone === 'residential' && building.residents > 0 && inside(map, building.cell))
      values[index(map, building.cell)] = score[building.wealth ?? 'mitjana'];
  return { width: map.width, height: map.height, values };
}
