// Task 037: streets with capacity, junctions, traffic lights and congestion-aware routing.
import { describe, expect, it } from 'vitest';
import type { GameState, MapData, Road } from '../core/contracts';
import { createGame } from '../engine/state';
import { computeTraffic } from './traffic';
import { LIGHT_PERIOD, jamCells, junctionDelay, junctionKeys, lightColour } from './roads';

const road = (x: number, y: number, type: Road['type'] = 'carrer'): Road => ({ cell: { x, y }, type, bikeLane: false });

describe('junctions and traffic lights', () => {
  it('a junction is a vehicle street with 3 or 4 vehicle neighbours', () => {
    const roads = [road(1, 1), road(0, 1), road(2, 1), road(1, 0), road(1, 2), road(5, 5), road(6, 5), road(7, 5, 'vianants'), road(6, 4, 'vianants'), road(6, 6, 'vianants')];
    expect([...junctionKeys(roads)]).toEqual(['1,1']); // the pedestrian crossing at 6,5 is not a car junction
  });

  it('the light gives green to one axis while the other is red, with amber in between, and repeats', () => {
    const cell = { x: 0, y: 0 };
    const seen = new Set<string>();
    for (let t = 0; t < LIGHT_PERIOD; t += 0.25) {
      const ns = lightColour(cell, 'ns', t), ew = lightColour(cell, 'ew', t);
      seen.add(`${ns}/${ew}`);
      expect(ns === 'green' && ew === 'green').toBe(false); // never both green
      expect(lightColour(cell, 'ns', t + LIGHT_PERIOD)).toBe(ns);
    }
    expect(seen).toEqual(new Set(['green/red', 'amber/red', 'red/green', 'red/amber']));
  });

  it('lights cost time on quiet streets and save it on busy ones', () => {
    expect(junctionDelay(true, 0)).toBeGreaterThan(junctionDelay(false, 0));
    expect(junctionDelay(true, 1.5)).toBeLessThan(junctionDelay(false, 1.5));
  });

  it('lists the worst jams first', () => {
    const grid = { width: 4, congestion: Float32Array.from([0, 1.4, 0.5, 2.2]) };
    expect(jamCells(grid, [road(0, 0), road(1, 0), road(2, 0), road(3, 0)]).map(entry => entry.cell.x)).toEqual([3, 1]);
  });
});

describe('car routes by travel time', () => {
  // A short street (top) and a longer detour by avenue (bottom), from (0,2) to (12,2): too far to walk.
  const setup = (avenue: boolean): { map: MapData; state: GameState } => {
    const width = 16, height = 6;
    const map: MapData = { width, height, tiles: Array(width * height).fill('grass'), initialRoads: [], initialBuildings: [], initialItems: [],
      landmarks: [], districts: [], riverPath: [] };
    const state = createGame(map);
    const roads: Road[] = [];
    for (let x = 0; x <= 12; x++) roads.push(road(x, 2));
    for (let y = 3; y <= 4; y++) { roads.push(road(0, y, avenue ? 'avinguda' : 'carrer')); roads.push(road(12, y, avenue ? 'avinguda' : 'carrer')); }
    for (let x = 1; x <= 11; x++) roads.push(road(x, 4, avenue ? 'avinguda' : 'carrer'));
    state.roads = roads;
    state.buildings = [
      { uid: 'home', cell: { x: 0, y: 1 }, zone: 'residential', density: 3, residents: 400, jobs: 0, occupancy: 1, satisfaction: 60 },
      { uid: 'work', cell: { x: 12, y: 1 }, zone: 'work', density: 3, residents: 0, jobs: 400, occupancy: 1, satisfaction: 60 },
    ];
    return { map, state };
  };

  it('a longer but faster avenue beats the short street (routes by time, not by cells)', () => {
    const { map, state } = setup(true);
    const grid = computeTraffic(map, state, 'mati');
    expect(grid.byMode.car[4 * map.width + 6]).toBeGreaterThan(0);
    expect(grid.byMode.car[2 * map.width + 6]).toBe(0);
  });

  it('a jammed short street sends part of the traffic onto the longer alternative', () => {
    const { map, state } = setup(false);
    const grid = computeTraffic(map, state, 'mati');
    expect(grid.byMode.car[2 * map.width + 6]).toBeGreaterThan(0);
    expect(grid.byMode.car[4 * map.width + 6]).toBeGreaterThan(0);
    expect(grid.stats.jammedCells).toBeGreaterThan(0);
    expect(grid.stats.carDelaySeconds).toBeGreaterThan(0);
  });

  it('with little traffic, all cars take the shortest street', () => {
    const { map, state } = setup(false);
    const grid = computeTraffic(map, state, 'nit');
    expect(grid.byMode.car[4 * map.width + 6]).toBe(0);
  });
});
