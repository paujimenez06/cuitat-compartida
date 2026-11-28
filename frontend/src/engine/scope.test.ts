import { describe, expect, it } from 'vitest';
import type { Building, MapData } from '../core/contracts';
import { catalog } from '../config';
import { Engine, forecastBuild, simulateAction } from './index';
import { homeProblems, layerDifference, primaryLayer, summarizeScope } from './scope';
import { defaultConfig as config } from './state';

function map(): MapData {
  const width = 20, height = 12;
  const tiles: MapData['tiles'] = new Array(width * height).fill('grass');
  for (let x = 0; x < width; x++) tiles[6 * width + x] = 'road';
  return { width, height, tiles, initialRoads: Array.from({ length: width }, (_, x) => ({ cell: { x, y: 6 }, type: 'carrer' as const, bikeLane: false })),
    initialBuildings: [], initialItems: [], landmarks: [], districts: [], riverPath: [] };
}
const home = (uid: string, x: number, satisfaction = 60): Building => ({
  uid, cell: { x, y: 5 }, zone: 'residential', density: 1, residents: 10, jobs: 0, occupancy: 1, satisfaction, wealth: 'mitjana' });
const settings = { ...config, protagonists: [] };

describe('scope of a decision (task 014)', () => {
  it('each tool opens the layer it changes the most', () => {
    expect(primaryLayer(catalog.find(item => item.id === 'terrace'))).toBe('noise');
    expect(primaryLayer(catalog.find(item => item.id === 'streetlight'))).toBe('light');
    expect(primaryLayer(catalog.find(item => item.id === 'carrer'))).not.toBeNull();
    expect(primaryLayer(null)).toBeNull();
  });
  it('a terrace makes nearby homes worse (red, ▼) and far homes do not change', () => {
    const engine = new Engine(map(), settings);
    engine.state.money = 1e5;
    engine.state.buildings.push(home('near', 4), home('far', 18));
    const action = { kind: 'placeItem' as const, itemId: 'terrace', cell: { x: 5, y: 5 } };
    const forecast = forecastBuild(engine.map, engine.state, action, config);
    expect(forecast.buildings!.near).toBeLessThan(-1);
    expect(Math.abs(forecast.buildings!.far)).toBeLessThan(1);
    expect(summarizeScope(forecast.buildings!)).toEqual({ homes: 1, better: 0, worse: 1 });
    const after = simulateAction(engine.state, action, config)!;
    const diff = layerDifference(engine.map, engine.state, after, 'noise', 'nit', config);
    expect(diff[5 * 20 + 5]).toBeLessThan(0);
    expect(diff[11 * 20 + 19]).toBeCloseTo(0);
  });
  it('explains why a home is unhappy with up to three causes, worst homes first', () => {
    const engine = new Engine(map(), settings);
    engine.state.money = 1e5;
    engine.state.buildings.push(home('sad', 4, 30), home('ok', 15, 80));
    engine.buyItem('terrace', { x: 5, y: 5 });
    const problems = homeProblems(engine.map, engine.state, config);
    expect(problems[0].building.uid).toBe('sad');
    expect(problems[0].causes.length).toBeGreaterThan(0);
    expect(problems[0].causes.length).toBeLessThanOrEqual(3);
    // No streetlights yet: at night the street is dark, which weighs more than the terrace noise.
    expect(problems[0].causes[0].id).toBe('safety');
    expect(problems[0].causes[0].icon).toBe('🌑');
    expect(homeProblems(engine.map, engine.state, config, { onlyBelow: 50 }).map(entry => entry.building.uid)).toEqual(['sad']);
  });
});
