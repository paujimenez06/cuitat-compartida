import { describe, expect, it } from 'vitest';
import { map as cityMap } from '../config';
import type { DecisionRecord, GameState, MapData, Road } from '../core/contracts';
import { createGame } from '../engine/state';
import { computeLayers } from '../engine/layers';
import { buildMandateReview } from '../engine/mandate';
import { createBusLine, removeBusLine } from './bus';
import { createRoadNetwork, distance, findPath } from './routes';
import { chooseTransport, computeTraffic, createTrafficSimulation } from './traffic';

function fixture(): { map: MapData; state: GameState } {
  const map: MapData = { width: 24, height: 8, tiles: Array(192).fill('grass'),
    initialRoads: Array.from({ length: 21 }, (_, x) => ({ cell: { x, y: 3 }, type: 'carrer', bikeLane: false })),
    initialBuildings: [
      { uid: 'home-a', cell: { x: 1, y: 2 }, zone: 'residential', density: 1, residents: 60, jobs: 0, occupancy: 1, satisfaction: 60 },
      { uid: 'home-b', cell: { x: 7, y: 2 }, zone: 'residential', density: 1, residents: 30, jobs: 0, occupancy: 1, satisfaction: 60 },
      { uid: 'office', cell: { x: 20, y: 2 }, zone: 'work', density: 1, residents: 0, jobs: 80, occupancy: 1, satisfaction: 60 },
    ], initialItems: [], districts: [], landmarks: [], riverPath: [] };
  const state = createGame(map); state.protagonists = []; return { map, state };
}
const sum = (values: Float32Array) => values.reduce((total, value) => total + value, 0);

describe('road routing and invalidation', () => {
  it('routes along four-neighbour roads from adjacent building entrances', () => {
    const { state } = fixture(); const network = createRoadNetwork(state.roads);
    const path = findPath(network, { x: 1, y: 2 }, { x: 20, y: 2 }, 'car')!;
    expect(path[0]).toEqual({ x: 1, y: 3 }); expect(path.at(-1)).toEqual({ x: 20, y: 3 });
    expect(path).toHaveLength(20);
    expect(path.every((cell, i) => i === 0 || distance(path[i - 1], cell) === 1)).toBe(true);
    path[0].x = 999;
    expect(findPath(network, { x: 1, y: 2 }, { x: 20, y: 2 }, 'car')![0].x).toBe(1);
    expect(findPath(network, { x: 10, y: 0 }, { x: 20, y: 2 }, 'pedestrian')).toBeNull();
  });
  it('allows pedestrians/bicycles and forbids cars/buses through vianants, including cached routes', () => {
    const { state } = fixture(); const network = createRoadNetwork(state.roads);
    const from = { x: 0, y: 3 }, to = { x: 20, y: 3 };
    expect(findPath(network, from, to, 'car')).not.toBeNull();
    state.roads[10].type = 'vianants';
    expect(network.update(state.roads)).toBe(true);
    expect(findPath(network, from, to, 'car')).toBeNull(); expect(findPath(network, from, to, 'bus')).toBeNull();
    expect(findPath(network, from, to, 'pedestrian')).toHaveLength(21);
    expect(findPath(network, from, to, 'bike')).toHaveLength(21);
    expect(network.update(structuredClone(state.roads))).toBe(false);
    state.roads.splice(10, 1); network.update(state.roads);
    expect(findPath(network, from, to, 'pedestrian')).toBeNull();
  });
  it('uses a legal car detour and roads on bridge cells', () => {
    const { map, state } = fixture(); state.roads[10].type = 'vianants'; map.tiles[3 * 24 + 12] = 'bridge';
    const bypass: Road[] = [9, 10, 11].map(x => ({ cell: { x, y: 4 }, type: 'carrer', bikeLane: false }));
    state.roads.push(...bypass);
    const path = findPath(createRoadNetwork(state.roads), { x: 1, y: 2 }, { x: 20, y: 2 }, 'car')!;
    expect(path.some(cell => cell.x === 10 && cell.y === 3)).toBe(false);
    expect(path.some(cell => cell.x === 12 && cell.y === 3)).toBe(true);
  });
});

describe('transport choice and bus lines', () => {
  it('chooses walking through 8 edges, then bicycle at 50% lane coverage, otherwise car', () => {
    const { state } = fixture(); const network = createRoadNetwork(state.roads);
    expect(chooseTransport(network, { x: 0, y: 3 }, { x: 8, y: 3 })?.mode).toBe('pedestrian');
    expect(chooseTransport(network, { x: 0, y: 3 }, { x: 9, y: 3 })?.mode).toBe('car');
    for (const road of state.roads.slice(0, 5)) road.bikeLane = true; network.update(state.roads);
    expect(chooseTransport(network, { x: 0, y: 3 }, { x: 9, y: 3 })?.mode).toBe('bike');
    state.roads[4].bikeLane = false; network.update(state.roads);
    expect(chooseTransport(network, { x: 0, y: 3 }, { x: 9, y: 3 })?.mode).toBe('car');
  });
  it('chooses bus only with reachable nearby stops on the same line and preserves walking priority', () => {
    const { state } = fixture(); const network = createRoadNetwork(state.roads);
    const line = createBusLine(state, [{ x: 1, y: 3 }, { x: 20, y: 3 }], network)!;
    const choice = chooseTransport(network, { x: 1, y: 2 }, { x: 20, y: 2 }, [line]);
    expect(choice?.mode).toBe('bus'); expect(choice?.busLineId).toBe(line.id);
    expect(chooseTransport(network, { x: 1, y: 3 }, { x: 8, y: 3 }, [line])?.mode).toBe('pedestrian');
    expect(chooseTransport(network, { x: 5, y: 2 }, { x: 20, y: 2 }, [line])?.mode).toBe('car');
    const split = [{ ...line, stops: [line.stops[0]] }, { ...line, id: 'other', stops: [line.stops[1]] }];
    expect(chooseTransport(network, { x: 1, y: 2 }, { x: 20, y: 2 }, split)?.mode).toBe('car');
  });
  it('creates complete circular lines, accepts placed stops and names lines uniquely after removal', () => {
    const { state } = fixture();
    state.items.push({ uid: 'stop', itemId: 'bus_stop', cell: { x: 1, y: 2 } });
    const line = createBusLine(state, [{ x: 1, y: 2 }, { x: 20, y: 3 }])!;
    expect(line.name).toBe('Línia 1'); expect(line.stops[0]).toEqual({ x: 1, y: 3 });
    expect(line.path[0]).toEqual(line.path.at(-1));
    expect(line.path.every((cell, i) => i === 0 || distance(line.path[i - 1], cell) === 1)).toBe(true);
    expect(state.decisions.at(-1)?.kind).toBe('createBusLine');
    line.stops[0].x = 999; expect(state.busLines[0].stops[0].x).toBe(1);
    expect(removeBusLine(state, line.id)).toBe(true); expect(removeBusLine(state, line.id)).toBe(false);
    expect(createBusLine(state, [{ x: 1, y: 3 }, { x: 20, y: 3 }])?.name).toBe('Línia 2');
  });
  it('fails without changing state for disconnected, pedestrian-only or missing stops', () => {
    const { state } = fixture(); state.roads[10].type = 'vianants';
    const before = JSON.stringify(state);
    for (const stops of [[{ x: 1, y: 3 }, { x: 20, y: 3 }], [{ x: 1, y: 3 }], [{ x: 10, y: 3 }, { x: 20, y: 3 }], [{ x: 1, y: 0 }, { x: 20, y: 3 }]]) {
      expect(createBusLine(state, stops)).toBeNull(); expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe('statistical traffic', () => {
  it('puts more traffic on shared streets, more at morning peak, and none outside roads', () => {
    const { map, state } = fixture();
    const morning = computeTraffic(map, state, 'mati'), afternoon = computeTraffic(map, state, 'tarda'), dawn = computeTraffic(map, state, 'matinada');
    expect(morning.values[3 * 24 + 10]).toBeGreaterThan(morning.values[3 * 24 + 3]);
    expect(sum(morning.values)).toBeGreaterThan(sum(afternoon.values));
    expect(sum(dawn.values)).toBeLessThan(sum(morning.values));
    expect(morning.values[0]).toBe(0); expect(morning.values.every(value => value >= 0 && value <= 100)).toBe(true);
    expect(Object.values(morning.stats.modePercent).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(morning.stats.averageTripSeconds).toBeGreaterThan(0);
  });
  it('reduces car traffic when a usable bus serves homes and jobs', () => {
    const { map, state } = fixture(); const before = computeTraffic(map, state);
    expect(createBusLine(state, [{ x: 1, y: 3 }, { x: 20, y: 3 }])).not.toBeNull();
    const after = computeTraffic(map, state);
    expect(after.stats.modeTrips.bus).toBeGreaterThan(0);
    expect(after.stats.modeTrips.car).toBeLessThan(before.stats.modeTrips.car);
    expect(sum(after.byMode.car)).toBeLessThan(sum(before.byMode.car));
    expect(sum(after.values)).toBeLessThan(sum(before.values));
    state.roads[10].type = 'vianants';
    expect(computeTraffic(map, state).busLines).toHaveLength(0);
  });
  it('chains three care legs for 15% of each home in the morning and afternoon', () => {
    const { map, state } = fixture(); state.buildings = [state.buildings[0]];
    state.items = [{ uid: 'school', itemId: 'school', cell: { x: 5, y: 2 } }, { uid: 'market', itemId: 'market', cell: { x: 12, y: 2 } }];
    for (const period of ['mati', 'tarda'] as const) {
      const trips = computeTraffic(map, state, period).trips.filter(trip => trip.purpose === 'care');
      expect(trips).toHaveLength(3); expect(trips.map(trip => trip.people)).toEqual([9, 9, 9]);
      expect(trips[0].route[0]).toEqual(trips[2].route.at(-1));
      expect(trips.every(trip => trip.groupId === null)).toBe(true);
    }
    expect(computeTraffic(map, state, 'nit').trips.filter(trip => trip.purpose === 'care')).toHaveLength(0);
  });
  it('sends students to the strongest current activity source and increases youth nightlife at weekends', () => {
    const { map, state } = fixture();
    state.items = [{ uid: 'stage', itemId: 'event_stage', cell: { x: 10, y: 2 } }, { uid: 'bench', itemId: 'bench', cell: { x: 18, y: 2 } }];
    const student = computeTraffic(map, state, 'mati').trips.find(trip => trip.groupId === 'estudiants')!;
    expect(student.route.at(-1)).toEqual({ x: 10, y: 3 });
    const weekdays = computeTraffic(map, state, 'nit').trips.filter(trip => trip.groupId === 'joves').reduce((sum, trip) => sum + trip.people, 0);
    state.time.dayOfWeek = 5;
    const weekend = computeTraffic(map, state, 'nit').trips.filter(trip => trip.groupId === 'joves').reduce((sum, trip) => sum + trip.people, 0);
    expect(weekend).toBeGreaterThan(weekdays);
  });
  it('caches unchanged states, ignoring money and happiness, and refreshes relevant changes', () => {
    const { map, state } = fixture(); const simulation = createTrafficSimulation(map);
    const first = simulation.update(state); state.money++; state.happiness.general = 20;
    expect(simulation.update(state)).toBe(first); expect(simulation.recalculations).toBe(1);
    state.buildings[0].residents++; expect(simulation.update(state)).not.toBe(first);
    state.roads[0].bikeLane = true; simulation.update(state);
    createBusLine(state, [{ x: 1, y: 3 }, { x: 20, y: 3 }]); simulation.update(state);
    simulation.update(state, 'nit'); expect(simulation.recalculations).toBe(5);
  });
  it('keeps the real map connected and results deterministic', () => {
    const state = createGame(cityMap); const before = JSON.stringify(state);
    const a = computeTraffic(cityMap, state), b = computeTraffic(cityMap, state);
    expect(a.stats.totalTrips).toBeGreaterThan(0); expect(a.values).toEqual(b.values); expect(a.trips).toEqual(b.trips);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('traffic layers and mandate data', () => {
  it('uses real traffic as authoritative and adds 0.4 times intensity in day and 0.6 at night', () => {
    const { map, state } = fixture(); state.roads = [{ cell: { x: 4, y: 3 }, type: 'carrer', bikeLane: false }];
    const traffic = computeTraffic(map, state); traffic.values[3 * 24 + 4] = 50;
    const zero = { base: { noise: 0, light: 0, activity: 0 } };
    const previous = computeLayers(map, state, 'mati', undefined, zero);
    const next = computeLayers(map, state, 'mati', undefined, { ...zero, traffic });
    expect(next.traffic[3 * 24 + 4]).toBe(50); expect(next.noise[3 * 24 + 4] - previous.noise[3 * 24 + 4]).toBe(20);
    const night = computeLayers(map, state, 'nit', undefined, { ...zero, traffic: { ...traffic, period: 'nit' } });
    expect(night.noise[3 * 24 + 4]).toBe(35);
    state.roads[0].type = 'vianants';
    expect(computeLayers(map, state, 'mati', undefined, { ...zero, traffic }).noise[3 * 24 + 4]).toBe(12);
    expect(() => computeLayers(map, state, 'nit', undefined, { traffic })).toThrow();
  });
  it('selects the five largest impacts, maps protagonist effects to groups, and keeps snapshots independent', () => {
    const { state } = fixture();
    state.protagonists = [createGame(cityMap).protagonists[0]];
    const records: DecisionRecord[] = Array.from({ length: 8 }, (_, i) => ({ id: `d-${i}`, day: i,
      kind: 'measure', summary: `Decisió ${i}`, impacts: [
        { target: { kind: 'colectivo', id: 'joves' }, delta: i, memory: null },
        { target: { kind: 'protagonist', id: 'montse' }, delta: -i, memory: null },
      ] }));
    state.decisions = records;
    state.happinessHistory = [0, 3, 7].map(day => ({ day, happiness: structuredClone(state.happiness) }));
    state.happinessHistory[0].happiness.byGroup.joves = 40; state.happinessHistory[2].happiness.byGroup.joves = 70;
    const before = JSON.stringify(state), review = buildMandateReview(state, 0, 7);
    expect(review.decisions.map(entry => entry.decision.id)).toEqual(['d-7', 'd-6', 'd-5', 'd-4', 'd-3']);
    expect(review.decisions[0].winners.joves).toBe(7); expect(review.decisions[0].losers.gent_gran).toBe(-7);
    expect(review.start.joves).toBe(40); expect(review.end.joves).toBe(70); expect(review.difference.joves).toBe(30);
    expect(JSON.stringify(state)).toBe(before);
    review.history[0].happiness.general = 0; review.indicators.noise = 999;
    expect(state.happinessHistory[0].happiness.general).toBe(60); expect(state.indicators.noise).not.toBe(999);
  });
  it('fills missing impacts with recent construction/policy records and filters the mandate interval', () => {
    const { state } = fixture();
    state.decisions = Array.from({ length: 9 }, (_, i) => ({ id: `d-${i}`, day: i, kind: i % 2 ? 'buyItem' : 'activatePolicy', summary: 'Canvi', impacts: [] }));
    state.decisions.push({ id: 'irrelevant', day: 7, kind: 'ignore', summary: 'Sense acció', impacts: [] });
    expect(buildMandateReview(state, 1, 7).decisions.map(entry => entry.decision.id)).toEqual(['d-7', 'd-6', 'd-5', 'd-4', 'd-3']);
    expect(buildMandateReview(state, 2, 2).history).toEqual([]);
    expect(buildMandateReview(state, 2, 2).start).toEqual(state.happiness.byGroup);
    expect(() => buildMandateReview(state, 8, 2)).toThrow();
  });
  // Timing tests: retried because the full suite runs files in parallel and can slow one run.
  it('recalculates traffic for 150 buildings on 64 x 48 in under 50 ms', { retry: 2 }, () => {
    const map: MapData = { ...fixture().map, width: 64, height: 48, tiles: Array(64 * 48).fill('grass'),
      initialRoads: [], initialBuildings: [] };
    for (let y = 3; y < 48; y += 4) for (let x = 0; x < 64; x++) map.initialRoads.push({ cell: { x, y }, type: 'carrer', bikeLane: x < 32 });
    for (let y = 0; y < 48; y++) if (y % 4 !== 3) map.initialRoads.push({ cell: { x: 0, y }, type: 'carrer', bikeLane: false });
    const state = createGame(map); state.buildings = Array.from({ length: 150 }, (_, i) => ({
      uid: `b-${i}`, cell: { x: 1 + i % 61, y: 2 + 4 * (i % 11) }, zone: i % 5 ? 'residential' : 'work', density: 1,
      residents: i % 5 ? 8 : 0, jobs: i % 5 ? 0 : 32, occupancy: 1, satisfaction: 60,
    }));
    const times: number[] = [];
    for (let i = 0; i < 15; i++) { const start = performance.now(); computeTraffic(map, state); if (i >= 5) times.push(performance.now() - start); }
    times.sort((a,b) => a-b); const mean = times.reduce((a,b) => a+b,0) / times.length;
    console.info(`traffic: mean=${mean.toFixed(3)} ms, p95=${times[9].toFixed(3)} ms (150 buildings, 64x48, cold route cache)`);
    expect(mean).toBeLessThan(50); expect(times[9]).toBeLessThan(50);
  });
});
