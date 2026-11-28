import { describe, expect, it } from 'vitest';
import type { Building, MapData } from '../core/contracts';
import { defaultConfig as config } from './state';
import { Engine, getEconomy } from './index';
import { applyRents, buildingEconomy, computeLandValue, landValueAt, rentIndex, wealthForNewHousehold } from './land';
import { computeDemand } from '../sim/demand';

function map(): MapData {
  const width = 20, height = 12;
  const tiles: MapData['tiles'] = new Array(width * height).fill('grass');
  for (let x = 0; x < width; x++) tiles[6 * width + x] = 'road';
  return { width, height, tiles, initialRoads: Array.from({ length: width }, (_, x) => ({ cell: { x, y: 6 }, type: 'carrer' as const, bikeLane: false })),
    initialBuildings: [], initialItems: [], landmarks: [], districts: [], riverPath: [] };
}
const home = (uid: string, x: number, wealth?: Building['wealth']): Building => ({
  uid, cell: { x, y: 5 }, zone: 'residential', density: 1, residents: 10, jobs: 0, occupancy: 1, satisfaction: 60, ...(wealth ? { wealth } : {}) });
const settings = { ...config, protagonists: [] };

describe('land value, rent and wealth (task 020)', () => {
  it('parks and services raise land value; it fades with distance', () => {
    const engine = new Engine(map(), settings);
    const before = landValueAt(engine.landValue(), { x: 5, y: 5 });
    engine.state.money = 1e6;
    engine.buyItem('small_park', { x: 4, y: 3 });
    engine.buyItem('school', { x: 6, y: 4 });
    const grid = engine.landValue();
    expect(landValueAt(grid, { x: 5, y: 5 })).toBeGreaterThan(before + 10);
    expect(landValueAt(grid, { x: 5, y: 5 })).toBeGreaterThan(landValueAt(grid, { x: 18, y: 10 }));
  });
  it('rent grows with land value and density; limiting rents lowers it', () => {
    const engine = new Engine(map(), settings);
    expect(rentIndex(80, 1, engine.state)).toBeGreaterThan(rentIndex(30, 1, engine.state));
    expect(rentIndex(50, 3, engine.state)).toBeGreaterThan(rentIndex(50, 1, engine.state));
    const before = rentIndex(50, 1, engine.state);
    engine.state.activePolicies.push({ id: 'limitar_lloguers', scope: { kind: 'city' } });
    expect(rentIndex(50, 1, engine.state)).toBeLessThan(before);
  });
  it('new households follow land value, never a district name', () => {
    const engine = new Engine(map(), settings);
    expect(wealthForNewHousehold(20, 1, { x: 1, y: 5 }, engine.state)).toBe('baixa');
    expect(wealthForNewHousehold(90, 1, { x: 1, y: 5 }, engine.state)).toBe('alta');
  });
  it('households that cannot pay leave, the building moves up a wealth level and groups notice', () => {
    const engine = new Engine(map(), settings);
    engine.state.buildings.push(home('cheap', 5, 'baixa'));
    const land = computeLandValue(engine.map, engine.state);
    land.values.fill(95); // a big rise in land value
    expect(buildingEconomy(engine.state.buildings[0], land, engine.state).canPay).toBe(false);
    const moved = applyRents(engine.map, engine.state, config, land);
    expect(moved).toHaveLength(1);
    expect(engine.state.buildings[0].residents).toBeLessThan(10);
    expect(engine.state.buildings[0].wealth).toBe('mitjana');
    // Through the engine: rents far above any income → displacement event, log and group penalty.
    const pricey = { ...settings, balance: { ...config.balance, land: { ...config.balance.land, rentMin: 5 } } };
    const city = new Engine(map(), pricey);
    city.state.buildings.push(home('cheap', 5, 'baixa'));
    let events = 0; city.bus.on('householdsDisplaced', () => events++);
    city.checkRents();
    expect(events).toBe(1);
    expect(city.state.displacements).toHaveLength(1);
    expect(city.state.groupModifiers.joves).toBeLessThan(0);
  });
  it('taxes change income and demand, clamped to the bounds', () => {
    const engine = new Engine(map(), settings);
    engine.state.buildings.push(home('a', 2, 'mitjana'), { ...home('shop', 4), zone: 'commercial', residents: 0, jobs: 4 });
    const income = getEconomy(engine.state, config).income;
    const demand = computeDemand(engine.state);
    engine.setTaxes({ residential: 20, commercial: 99 });
    expect(engine.state.taxes).toEqual({ residential: 20, commercial: 25, work: 10 });
    expect(getEconomy(engine.state, config).income).toBeGreaterThan(income);
    expect(computeDemand(engine.state).residential).toBeLessThan(demand.residential);
    expect(engine.state.decisions.at(-1)?.kind).toBe('setTaxes');
  });
});
