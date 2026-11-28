import { describe, expect, it } from 'vitest';
import { catalog } from '../config';
import type { GameState, MapData } from '../core/contracts';
import { Engine } from '.';
import { createGame } from './state';
import { normalizeCity, planRoadRemoval, removeBuilding, removeRoads, variantFromUid } from './city';
import { growthTick } from '../sim';

/** 10×6 grass, one street along row 2 (x 0..9). Rows 1 and 3 have frontage. */
function town(): { map: MapData; state: GameState } {
  const map: MapData = {
    width: 10, height: 6, tiles: new Array(60).fill('grass'),
    initialRoads: Array.from({ length: 10 }, (_, x) => ({ cell: { x, y: 2 }, type: 'carrer' as const, bikeLane: false })),
    initialBuildings: [], initialItems: [], landmarks: [], districts: [], riverPath: [],
  };
  for (let x = 0; x < 10; x++) map.tiles[2 * 10 + x] = 'road';
  const state = createGame(map);
  state.protagonists = [];
  state.money = 1000;
  return { map, state };
}
const home = (uid: string, x: number, y: number) =>
  ({ uid, cell: { x, y }, zone: 'residential' as const, density: 1 as const, residents: 5, jobs: 0, occupancy: 1, satisfaction: 60 });

describe('normalizeCity (task 012)', () => {
  it('gives every building a façade side and a stable variant, and empties buildings without a street', () => {
    const { map, state } = town();
    state.buildings = [home('a', 3, 1), home('b', 3, 4)];
    const result = normalizeCity(state, map, catalog);
    expect(state.buildings[0].facing).toBe('s');
    expect(state.buildings[0].variant).toBe(variantFromUid('a'));
    expect(result.emptied).toEqual(['b']);
    expect(state.buildings[1].residents).toBe(0);
  });
  it('moves street furniture from land to a free sidewalk, or removes it with 50 % back', () => {
    const { map, state } = town();
    state.items = [
      { uid: 'bin', itemId: 'bin', cell: { x: 4, y: 1 } }, // land next to the street → sidewalk
      { uid: 'lost', itemId: 'bench', cell: { x: 4, y: 5 } }, // far from any street → removed
      { uid: 'fountain', itemId: 'fountain', cell: { x: 6, y: 1 } }, // land item stays
    ];
    const money = state.money;
    const result = normalizeCity(state, map, catalog);
    expect(state.items.find(item => item.uid === 'bin')).toMatchObject({ cell: { x: 4, y: 2 }, side: expect.any(String) });
    expect(result.removedItems).toEqual(['lost']);
    expect(state.money).toBe(money + catalog.find(item => item.id === 'bench')!.cost * 0.5);
    expect(state.items.some(item => item.uid === 'fountain')).toBe(true);
  });
  it('new games trust the map: no emptying and no refunds', () => {
    const { map, state } = town();
    state.buildings = [home('far', 3, 5)];
    const money = state.money;
    normalizeCity(state, map, catalog, { emptyWithoutAccess: false, refundRatio: 0 });
    expect(state.buildings[0].residents).toBe(5);
    expect(state.money).toBe(money);
  });
});

describe('demolition (task 012)', () => {
  it('previews and demolishes road cells: refund, furniture retired, houses without access emptied', () => {
    const { map, state } = town();
    // A side street at x=5 going down; a house at (6,4) only touches it.
    state.roads.push({ cell: { x: 5, y: 3 }, type: 'carrer', bikeLane: false }, { cell: { x: 5, y: 4 }, type: 'carrer', bikeLane: false });
    state.buildings = [home('side', 6, 4), home('main', 3, 1)];
    state.items = [{ uid: 'lamp', itemId: 'streetlight', cell: { x: 5, y: 4 }, side: 'e' }];
    const plan = planRoadRemoval(state, map, catalog, [{ x: 5, y: 3 }, { x: 5, y: 4 }, { x: 9, y: 5 }]);
    expect(plan.cells).toHaveLength(2);
    expect(plan.buildingsWithoutAccess).toEqual(['side']);
    expect(plan.items.map(item => item.uid)).toEqual(['lamp']);
    const road = catalog.find(item => item.id === 'carrer')!, lamp = catalog.find(item => item.id === 'streetlight')!;
    expect(plan.refund).toBe((2 * road.cost + lamp.cost) * 0.5);
    const money = state.money;
    removeRoads(state, map, catalog, plan.cells);
    expect(state.money).toBe(money + plan.refund);
    expect(state.items).toEqual([]);
    expect(state.buildings.find(b => b.uid === 'side')!.residents).toBe(0);
    expect(state.buildings.find(b => b.uid === 'main')!.residents).toBe(5);
    expect(state.decisions.at(-1)?.kind).toBe('demolishRoad');
  });
  it('removes a building but keeps its zone painted', () => {
    const { state } = town();
    state.zones = [{ cell: { x: 3, y: 1 }, type: 'residential' }];
    state.buildings = [home('a', 3, 1)];
    expect(removeBuilding(state, 'a')).toBe(true);
    expect(state.buildings).toEqual([]);
    expect(state.zones).toEqual([{ cell: { x: 3, y: 1 }, type: 'residential' }]);
    expect(removeBuilding(state, 'a')).toBe(false);
  });
  it('the engine emits roadRemoved, buildingRemoved and buildingsChanged', () => {
    const { map } = town();
    const engine = new Engine(map);
    const events: string[] = [];
    for (const name of ['roadRemoved', 'buildingRemoved', 'buildingsChanged'] as const) engine.bus.on(name, () => events.push(name));
    engine.state.buildings = [home('a', 3, 1)];
    expect(engine.demolishBuilding('a')).toBe(true);
    expect(engine.demolishRoads([{ x: 0, y: 2 }])).not.toBeNull();
    expect(events).toEqual(['buildingRemoved', 'buildingsChanged', 'roadRemoved', 'buildingsChanged']);
  });
});

describe('growth with frontage (task 012)', () => {
  it('builds only on lots touching a street, facing it, with a stable variant', () => {
    const { map } = town();
    const engine = new Engine(map);
    const state = engine.state;
    state.money = 1000;
    state.happiness.general = 100; // residential demand > 50
    state.zones = [{ cell: { x: 3, y: 1 }, type: 'residential' }, { cell: { x: 3, y: 0 }, type: 'residential' }];
    for (let i = 0; i < 5; i++) growthTick(state, map, 4, engine.config);
    const built = state.buildings.filter(b => b.uid.startsWith('sim-'));
    expect(built.map(b => b.cell)).toEqual([{ x: 3, y: 1 }]);
    expect(built[0].facing).toBe('s');
    expect(built[0].variant).toBe(variantFromUid(built[0].uid));
  });
});
