import { describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/contracts';
import { Engine, defaultConfig, forecastBuild, serialize } from '../engine';
import { computeDemand, createBusLine, paintZones } from '../sim';
import { createCity } from './city';
import { commitDecision, forecastImpacts } from './decisions';
import { createMandateController } from './mandate';
import { createCityFixture } from './fixtures';
import { map as lleida } from '../config';

function setup() {
  const map: MapData = { width: 24, height: 8, tiles: Array(192).fill('grass'), initialRoads: Array.from({ length: 24 }, (_, x) => ({
    cell: { x, y: 4 }, type: 'carrer', bikeLane: false,
  })), initialBuildings: [{ uid: 'home', cell: { x: 1, y: 3 }, zone: 'residential', density: 1, residents: 50, jobs: 0, occupancy: 1, satisfaction: 60 }],
    initialItems: [], landmarks: [], districts: [], riverPath: [] };
  const engine = new Engine(map, { ...defaultConfig, protagonists: [] });
  const view = { setAgents: vi.fn() };
  const city = createCity(engine, view, () => {}, false, { softRefreshMs: 0 });
  return { map, engine, city, view };
}

describe('city orchestration', () => {
  it('groups traffic recalculations caused by building growth (task 037)', () => {
    const { engine } = setup();
    const city = createCity(engine, { setAgents: vi.fn() }, () => {}, false, { softRefreshMs: 60_000 });
    const count = city.recalculations;
    for (let i = 0; i < 5; i++) { engine.bus.emit('buildingsChanged', { buildings: engine.state.buildings }); engine.advance(0.1); }
    expect(city.recalculations).toBe(count);
    expect(engine.buyRoad('carrer', [{ x: 2, y: 5 }, { x: 2, y: 6 }])).toBeTruthy(); engine.advance(0.1);
    expect(city.recalculations).toBe(count + 1); // streets still update at once
    city.dispose();
  });
  it('grows painted zones using elapsed game seconds, emits changes and updates demand', () => {
    const { engine, map, city } = setup(); const changed = vi.fn(); engine.bus.on('buildingsChanged', changed);
    const before = computeDemand(engine.state);
    paintZones(engine.state, map, [{ x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }], 'commercial', engine.config);
    engine.bus.emit('zonePainted', { zones: engine.state.zones });
    engine.setSpeed(4); engine.advance(0.99); expect(engine.state.buildings).toHaveLength(1);
    engine.advance(0.01); expect(engine.state.buildings.length).toBeGreaterThan(1);
    expect(changed).toHaveBeenCalledTimes(1); expect(computeDemand(engine.state).commercial).toBeLessThan(before.commercial);
    engine.pause('decision'); const population = structuredClone(engine.state.buildings); engine.advance(100);
    expect(engine.state.buildings).toEqual(population); city.dispose();
  });
  it('does not recalculate unchanged traffic each frame and refreshes it for streets and buses', () => {
    const { engine, city, view } = setup();
    engine.state.buildings.push({ ...engine.state.buildings[0], uid: 'job', cell: { x: 23, y: 3 }, residents: 0, zone: 'work', jobs: 100 });
    engine.bus.emit('buildingsChanged', { buildings: engine.state.buildings }); engine.advance(0.1);
    const count = city.recalculations, before = city.agents.map(agent => ({ ...agent.position }));
    engine.advance(0.1); expect(city.recalculations).toBe(count);
    expect(city.agents.some((agent, i) => agent.position.x !== before[i]?.x)).toBe(true);
    engine.addBikeLane(Array.from({ length: 24 }, (_, x) => ({ x, y: 4 }))); engine.advance(0);
    expect(city.recalculations).toBe(count + 1);
    expect(createBusLine(engine.state, [{ x: 1, y: 4 }, { x: 23, y: 4 }])).not.toBeNull();
    city.invalidate(); engine.advance(0); expect(city.traffic.stats.modeTrips.bus).toBeGreaterThan(0);
    expect(city.agents.some(agent => agent.kind === 'bus')).toBe(true);
    expect(engine.computeLayers('mati', { traffic: city.traffic }).traffic).toEqual(city.traffic.values);
    city.dispose(); const calls = view.setAgents.mock.calls.length; engine.advance(1); expect(view.setAgents).toHaveBeenCalledTimes(calls);
  });
  it('saves, reloads and continues with zones, grown buildings and bus lines', () => {
    const { engine, map, city } = setup();
    paintZones(engine.state, map, [{ x: 4, y: 3 }, { x: 5, y: 3 }], 'commercial', engine.config);
    engine.advance(4); createBusLine(engine.state, [{ x: 1, y: 4 }, { x: 23, y: 4 }]);
    const saved = serialize(engine.state); const previous = JSON.parse(saved);
    expect(engine.loadGame({ getItem: () => saved, setItem: () => {} })).toBe(true);
    expect(engine.state.zones).toEqual(previous.zones); expect(engine.state.buildings).toEqual(previous.buildings);
    expect(engine.state.busLines).toEqual(previous.busLines);
    engine.advance(1); expect(engine.state.time.dayProgress).toBeGreaterThan(previous.time.dayProgress); expect(city.agents.length).toBeGreaterThan(0);
    city.dispose();
  });
});

describe('decision impact journal', () => {
  it('rounds each target to one decimal, omitting changes smaller than half a point', () => {
    const { engine } = setup();
    const byGroup = { ...engine.state.happiness.byGroup, joves: 1.26, gent_gran: -0.49, families: -2.34 };
    const values = forecastImpacts({ byGroup: Object.fromEntries(Object.keys(byGroup).map(id => [id, ['joves', 'gent_gran', 'families'].includes(id) ? byGroup[id as keyof typeof byGroup] : 0])) as typeof byGroup,
      byProtagonist: { montse: -3.45, pau: 0.5, jordi: 0.499 } });
    expect(values.map(value => value.delta)).toEqual([1.3, -2.3, -3.5, 0.5]);
  });
  it('persists the forecast at confirmation and does not annotate an earlier action on failure', () => {
    const { engine } = setup(); const cell = { x: 1, y: 2 };
    const prediction = forecastBuild(engine.map, engine.state, { kind: 'placeItem', itemId: 'terrace', cell });
    commitDecision(engine, () => engine.buyItem('terrace', cell), { kind: 'placeItem', itemId: 'terrace', cell });
    expect(engine.state.decisions.at(-1)?.impacts).toEqual(forecastImpacts(prediction));
    const saved = structuredClone(engine.state.decisions); engine.state.money = 0;
    commitDecision(engine, () => engine.buyItem('terrace', cell), { kind: 'placeItem', itemId: 'terrace', cell });
    expect(engine.state.decisions).toEqual(saved);
  });
  it('compares targets for zone and bus actions without inventing immediate impacts', () => {
    const { engine, map } = setup();
    commitDecision(engine, () => paintZones(engine.state, map, [{ x: 2, y: 3 }], 'residential', engine.config));
    expect(engine.state.decisions.at(-1)?.impacts).toEqual([]);
    commitDecision(engine, () => createBusLine(engine.state, [{ x: 1, y: 4 }, { x: 23, y: 4 }]));
    expect(engine.state.decisions.at(-1)?.kind).toBe('createBusLine');
    expect(engine.state.decisions.at(-1)?.impacts).toEqual([]);
  });
});

describe('mandate schedule', () => {
  it('opens automatically at day 7 only once, pauses, and resumes until the next interval', () => {
    const { engine, city } = setup(); let close = () => {}; const show = vi.fn((_review, done) => { close = done; });
    const mandate = createMandateController(engine, show);
    engine.advance(240 * 14); expect(engine.state.time.day).toBe(7); expect(engine.state.time.speed).toBe(0); expect(show).toHaveBeenCalledTimes(1);
    engine.advance(240); expect(show).toHaveBeenCalledTimes(1); close(); expect(engine.state.time.speed).toBe(1);
    engine.advance(240 * 6); expect(show).toHaveBeenCalledTimes(1);
    engine.advance(240); expect(show).toHaveBeenCalledTimes(2);
    expect(show.mock.calls[1][0].fromDay).toBe(7); mandate.dispose(); city.dispose();
  });
  it('permits manual review and remembers its interval after save/load', () => {
    const { engine, city } = setup(); let close = () => {};
    const mandate = createMandateController(engine, (_review, done) => { close = done; });
    engine.setSpeed(4); mandate.launch(); expect(engine.state.time.speed).toBe(0); close(); expect(engine.state.time.speed).toBe(4);
    engine.state.time.day = 4; engine.state.time.dayOfWeek = 4; mandate.launch(); close();
    const saved = serialize(engine.state); mandate.dispose(); engine.loadGame({ getItem: () => saved, setItem: () => {} });
    const show = vi.fn(); const reloaded = createMandateController(engine, show);
    reloaded.check(); expect(show).not.toHaveBeenCalled(); reloaded.dispose(); city.dispose();
  });
});

describe('development load fixture', () => {
  it('provides 60 actual buildings and 150 real routed agents without altering configuration', () => {
    const before = JSON.stringify(lleida); const fixture = createCityFixture(lleida); const engine = new Engine(lleida);
    engine.loadGame({ getItem: () => serialize(fixture), setItem: () => {} }); const city = createCity(engine, { setAgents: () => {} });
    expect(fixture.buildings).toHaveLength(60);
    // Task 037: up to 150; a few vehicles may wait to set off so that none overlaps another.
    expect(city.agents.length).toBeLessThanOrEqual(150); expect(city.agents.length).toBeGreaterThan(120); expect(JSON.stringify(lleida)).toBe(before); city.dispose();
  });
});
