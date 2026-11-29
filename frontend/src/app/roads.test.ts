// Task 037: placing streets and traffic lights, and what the player is told when something is not possible.
import { describe, expect, it } from 'vitest';
import { catalog } from '../config';
import type { MapData, Road } from '../core/contracts';
import { createGame } from '../engine/state';
import { assessPlacement, trimRoadLine } from './build';

const width = 12, height = 8;
const map: MapData = { width, height, tiles: Array(width * height).fill('grass'), initialRoads: [], initialBuildings: [], initialItems: [],
  landmarks: [], districts: [], riverPath: [] };
const item = (id: string) => catalog.find(entry => entry.id === id)!;
const road = (x: number, y: number): Road => ({ cell: { x, y }, type: 'carrer', bikeLane: false });
const line = (y: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

describe('drawing streets', () => {
  it('a street drawn into a building stops just before it and says where', () => {
    const state = createGame(map); state.money = 10_000;
    state.buildings = [{ uid: 'b', cell: { x: 5, y: 2 }, zone: 'residential', density: 1, residents: 4, jobs: 0, occupancy: 1, satisfaction: 60 }];
    const trimmed = trimRoadLine(map, state, line(2, 1, 8), catalog);
    expect(trimmed.cells.map(cell => cell.x)).toEqual([1, 2, 3, 4]);
    expect(trimmed.blocked).toEqual({ x: 5, y: 2 });
    const placement = assessPlacement(map, state, item('carrer'), line(2, 1, 8), catalog);
    expect(placement.reason).toBeNull();
    expect(placement.cells).toHaveLength(4);
    expect(placement.preview.cost).toBe(4 * item('carrer').cost);
  });

  it('starting on a building is refused with a clear reason', () => {
    const state = createGame(map); state.money = 10_000;
    state.buildings = [{ uid: 'b', cell: { x: 1, y: 2 }, zone: 'residential', density: 1, residents: 4, jobs: 0, occupancy: 1, satisfaction: 60 }];
    expect(assessPlacement(map, state, item('carrer'), line(2, 1, 5), catalog).reason).toMatch(/No es pot començar/);
  });

  it('a bench or a streetlight on a street never blocks drawing another street across it (bug fix)', () => {
    const state = createGame(map); state.money = 10_000;
    state.roads = line(3, 0, 10).map(cell => road(cell.x, cell.y));
    state.items = [{ uid: 'bench', itemId: 'bench', cell: { x: 4, y: 3 }, side: 'n' }, { uid: 'lamp', itemId: 'streetlight', cell: { x: 4, y: 3 }, side: 's' }];
    const across = Array.from({ length: 5 }, (_, i) => ({ x: 4, y: 1 + i }));
    const placement = assessPlacement(map, state, item('carrer'), across, catalog);
    expect(placement.reason).toBeNull();
    expect(placement.blocked ?? null).toBeNull();
  });
});

describe('traffic lights', () => {
  const crossing = () => {
    const state = createGame(map); state.money = 10_000;
    state.roads = [...line(3, 0, 8).map(cell => road(cell.x, cell.y)), ...[1, 2, 4, 5].map(y => road(4, y))];
    return state;
  };
  it('go only on a junction, one per junction', () => {
    const state = crossing();
    expect(assessPlacement(map, state, item('semafor'), [{ x: 4, y: 3 }], catalog).reason).toBeNull();
    expect(assessPlacement(map, state, item('semafor'), [{ x: 2, y: 3 }], catalog).reason).toMatch(/encreuament/);
    expect(assessPlacement(map, state, item('semafor'), [{ x: 0, y: 0 }], catalog).reason).toMatch(/encreuament/);
    state.items.push({ uid: 'light', itemId: 'semafor', cell: { x: 4, y: 3 } });
    expect(assessPlacement(map, state, item('semafor'), [{ x: 4, y: 3 }], catalog).reason).toMatch(/ja té un semàfor/);
  });

  it('a light on a junction does not block streets through it', () => {
    const state = crossing();
    state.items.push({ uid: 'light', itemId: 'semafor', cell: { x: 4, y: 3 } });
    expect(trimRoadLine(map, state, line(3, 0, 10), catalog).blocked).toBeNull();
  });
});
