import { describe, expect, it } from 'vitest';
import * as config from '../config';
import type { GameState, MapData, RoadType } from '../core/contracts';
import { EventBus } from '../core/events';
import { Engine, activatePolicy, advance, buyItem, buyRoad, computeLayers, createGame, deactivatePolicy,
  deserialize, getEconomy, loadGame, pause, removeItem, resume, sampleLayers, saveGame, serialize,
  setSpeed, skipToPeriod, type SaveStorage } from './index';

function map(width = 12, height = 8): MapData {
  return { width, height, tiles: Array(width * height).fill('grass'),
    initialRoads: [{ cell: { x: 3, y: 3 }, type: 'carrer', bikeLane: false }],
    initialBuildings: [
      { uid: 'home', cell: { x: 3, y: 4 }, zone: 'residential', density: 1, residents: 50, jobs: 0, occupancy: 1, satisfaction: 60 },
      { uid: 'shop', cell: { x: 4, y: 3 }, zone: 'commercial', density: 1, residents: 0, jobs: 10, occupancy: 0.5, satisfaction: 60 },
    ], initialItems: [{ uid: 'initial-lamp', itemId: 'streetlight', cell: { x: 4, y: 4 } }],
    landmarks: [], districts: [], riverPath: [] };
}
function emptyGame(): GameState {
  const state = createGame(map());
  state.roads = []; state.items = []; state.buildings = [];
  return state;
}
function storage(): SaveStorage {
  const values = new Map<string, string>();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } };
}

describe('initial state', () => {
  it('creates a serializable and independent game from map and configuration', () => {
    const source = map();
    const state = createGame(source, { ...config, randomSeed: 42 });
    expect(state.money).toBe(5000);
    expect(state.randomSeed).toBe(42);
    expect(state.protagonists.map(person => person.id)).toEqual(['montse', 'pau', 'jordi', 'laia']);
    expect(state.items).toEqual(source.initialItems);
    expect(state.buildings).toEqual(source.initialBuildings);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    state.roads[0].cell.x = 99;
    state.protagonists[0].memory.push({ id: 'm', day: 0, text: 'Record', modifier: 1, causeId: null });
    expect(source.initialRoads[0].cell.x).toBe(3);
    expect(config.protagonists[0].memory).toHaveLength(0);
  });
});

describe('clock', () => {
  it.each([0, 1, 2, 4] as const)('advances at speed %s', speed => {
    const state = emptyGame();
    setSpeed(state, speed);
    const result = advance(state, 10);
    expect(result.gameSeconds).toBe(10 * speed);
    expect(state.time.dayProgress).toBeCloseTo(10 * speed / 240);
  });
  it('returns every crossed period, including across days and weeks', () => {
    const state = emptyGame();
    const result = advance(state, 240 * 8 + 120);
    expect(result.changes).toHaveLength(34);
    expect(result.changes.slice(0, 4).map(change => change.current)).toEqual(['tarda', 'nit', 'matinada', 'mati']);
    expect(state.time).toEqual({ day: 8, dayOfWeek: 1, dayProgress: 0.5, period: 'nit', speed: 1 });
    expect(result.changes[0].time.dayProgress).toBe(0.25);
  });
  it('uses injected timing', () => {
    const state = emptyGame();
    const balance = structuredClone(config.balance);
    balance.time.daySeconds = 80;
    advance(state, 20, balance);
    expect(state.time.period).toBe('tarda');
  });
  it('keeps all pause reasons, restores requested speed and ignores unknown resumes', () => {
    const state = emptyGame();
    setSpeed(state, 2);
    pause(state, 'conflict'); pause(state, 'assembly'); pause(state, 'assembly');
    expect(advance(state, 90).gameSeconds).toBe(0);
    resume(state, 'unknown'); resume(state, 'conflict');
    expect(state.time.speed).toBe(0);
    setSpeed(state, 4);
    expect(state.time.speed).toBe(0);
    expect(skipToPeriod(state, 'nit').gameSeconds).toBe(0);
    resume(state, 'assembly');
    expect(state.time.speed).toBe(4);
    expect(advance(state, 15).changes[0].current).toBe('tarda');
  });
  it('preserves a manual pause when the modal closes', () => {
    const state = emptyGame();
    setSpeed(state, 0); pause(state, 'decision'); resume(state, 'decision');
    expect(state.time.speed).toBe(0);
  });
  it('skips to the next night and wraps to the next occurrence, preserving speed', () => {
    const state = emptyGame();
    setSpeed(state, 0);
    expect(skipToPeriod(state, 'nit').gameSeconds).toBe(120);
    expect(state.time.period).toBe('nit');
    expect(state.time.speed).toBe(0);
    expect(skipToPeriod(state, 'nit').gameSeconds).toBe(240);
    expect(state.time.day).toBe(1);
    skipToPeriod(state, 'mati');
    expect(state.time.day).toBe(2);
  });
  it('does not drift at boundaries after small frames', () => {
    const state = emptyGame();
    for (let i = 0; i < 3600; i++) advance(state, 1 / 60);
    expect(state.time.dayProgress).toBeCloseTo(0.25, 10);
    expect(state.time.period).toBe('tarda');
  });
  it('rejects invalid elapsed times and speeds', () => {
    const state = emptyGame();
    for (const seconds of [-1, NaN, Infinity]) expect(() => advance(state, seconds)).toThrow();
    expect(() => setSpeed(state, 3 as never)).toThrow();
  });
});

describe('economy and decisions', () => {
  it.each([0, 100])('uses the resident, occupied commercial and service taxes at happiness %s', happiness => {
    const state = createGame(map());
    state.happiness.general = happiness;
    state.items.push({ uid: 'terrace', itemId: 'terrace', cell: { x: 1, y: 1 } });
    const result = getEconomy(state);
    expect(result.income).toBeCloseTo((50 * 0.03 + 0.3 * 0.5 + 1.5) * (0.5 + happiness / 100));
    expect(result.maintenance).toBeCloseTo(0.006 + 0.06);
    expect(result.net).toBeCloseTo(result.income - result.maintenance);
  });
  it('charges policy maintenance per game minute and allows scheduled policy revenue', () => {
    const state = emptyGame();
    state.happiness.general = 50;
    activatePolicy(state, 'zone_30');
    activatePolicy(state, 'civic_fines');
    expect(getEconomy(state).maintenance).toBeCloseTo(20 / 60);
    expect(getEconomy(state).income).toBeCloseTo(20 / 60);
    activatePolicy(state, 'street_educators');
    expect(getEconomy(state).maintenance).toBeCloseTo(20 / 60);
    skipToPeriod(state, 'nit');
    expect(getEconomy(state).maintenance).toBeCloseTo(80 / 60);
    expect(getEconomy(state, config, { busLineCount: 2 }).maintenance).toBeCloseTo(80 / 60 + 0.4);
  });
  it('counts stage income only during events, while keeping its maintenance', () => {
    const state = emptyGame();
    state.happiness.general = 50;
    buyItem(state, 'event_stage', { x: 2, y: 2 });
    expect(getEconomy(state)).toEqual({ income: 0, maintenance: 0.5, net: -0.5 });
    expect(getEconomy(state, config, { eventActive: true }).income).toBe(4);
  });
  it('fails atomically without money or with unknown IDs', () => {
    const state = emptyGame();
    state.money = 0;
    const before = structuredClone(state);
    expect(buyRoad(state, 'carrer', [{ x: 1, y: 1 }])).toBeNull();
    expect(buyItem(state, 'streetlight', { x: 1, y: 1 })).toBeNull();
    expect(activatePolicy(state, 'zone_30')).toBeNull();
    expect(buyItem(state, 'missing', { x: 1, y: 1 })).toBeNull();
    expect(buyRoad(state, 'bench', [{ x: 1, y: 1 }])).toBeNull();
    expect(buyRoad(state, 'carrer', [])).toBeNull();
    expect(removeItem(state, 'missing')).toBe(false);
    expect(deactivatePolicy(state, 'missing')).toBe(false);
    expect(state).toEqual(before);
  });
  it('never duplicates roads and charges only new cells', () => {
    const state = emptyGame();
    expect(buyRoad(state, 'carrer', [{ x: 1, y: 2 }, { x: 2, y: 2 }])).toHaveLength(2);
    const money = state.money;
    const added = buyRoad(state, 'carrer', [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 2 }]);
    expect(added).toHaveLength(1);
    expect(state.roads).toHaveLength(3);
    expect(state.money).toBe(money - 20);
    expect(buyRoad(state, 'carrer', [{ x: 1, y: 2 }])).toBeNull();
  });
  it('charges roads per cell, clones inputs and records each successful action', () => {
    const state = emptyGame();
    const cells = [{ x: 1, y: 2 }, { x: 2, y: 2 }];
    expect(buyRoad(state, 'carrer', cells)).toHaveLength(2);
    cells[0].x = 999;
    expect(state.roads[0].cell.x).toBe(1);
    expect(state.money).toBe(4960);
    const item = buyItem(state, 'streetlight', { x: 3, y: 2 })!;
    expect(state.money).toBe(4900);
    expect(removeItem(state, item.uid)).toBe(true);
    expect(state.money).toBe(4930);
    expect(removeItem(state, item.uid)).toBe(false);
    const active = activatePolicy(state, 'zone_30');
    expect(active).not.toBeNull();
    expect(activatePolicy(state, 'zone_30')).toBeNull();
    expect(deactivatePolicy(state, 'zone_30')).toBe(true);
    expect(state.decisions).toHaveLength(5);
    expect(new Set(state.decisions.map(record => record.id)).size).toBe(5);
    expect(state.money).toBe(4930);
  });
});

/** Layer mechanics are tested from a zero base; the tuned base lives in BASE_LAYERS. */
const ZERO_BASE = { base: { noise: 0, light: 0, activity: 0 } };

describe('spatial layers', () => {
  it('uses radial linear attenuation and only active periods', () => {
    const state = emptyGame();
    buyItem(state, 'streetlight', { x: 4, y: 4 });
    const day = computeLayers(map(), state, 'mati', undefined, ZERO_BASE);
    const night = computeLayers(map(), state, 'nit', undefined, ZERO_BASE);
    expect(day.light[4 * 12 + 4]).toBe(0);
    expect(night.light[4 * 12 + 4]).toBe(40);
    expect(night.light[4 * 12 + 5]).toBeCloseTo(40 * 2 / 3, 4);
    expect(night.light[4 * 12 + 6]).toBeCloseTo(40 / 3, 4);
    expect(night.light[4 * 12 + 8]).toBe(0);
    expect(night.light[5 * 12 + 5]).toBeCloseTo(40 * (1 - Math.SQRT2 / 3), 4);
    expect(night.light).toBeInstanceOf(Float32Array);
  });
  it.each(['carrer', 'avinguda', 'vianants'] as RoadType[])('emits statistical traffic for %s', type => {
    const state = emptyGame();
    state.roads = [{ cell: { x: 4, y: 4 }, type, bikeLane: false }];
    const grid = computeLayers(map(), state, 'mati', undefined, ZERO_BASE);
    expect(grid.traffic[4 * 12 + 4]).toBe({ carrer: 10, avinguda: 20, vianants: 0 }[type]);
    expect(grid.noise[4 * 12 + 4]).toBe({ carrer: 5, avinguda: 10, vianants: 0 }[type]);
  });
  it('adds occupied commerce activity and afternoon/night noise', () => {
    const state = createGame(map());
    state.roads = []; state.items = [];
    const day = computeLayers(map(), state, 'mati', undefined, ZERO_BASE);
    const night = computeLayers(map(), state, 'nit', undefined, ZERO_BASE);
    expect(day.activity[3 * 12 + 4]).toBe(4);
    expect(day.noise[3 * 12 + 4]).toBe(0);
    expect(night.noise[3 * 12 + 4]).toBe(3);
  });
  it('applies city and selected-cell policies once within their weekdays and periods', () => {
    const state = emptyGame();
    activatePolicy(state, 'night_bus');
    activatePolicy(state, 'night_collection', { kind: 'cells', cells: [{ x: 2, y: 2 }, { x: 2, y: 2 }] });
    activatePolicy(state, 'weekend_pedestrian');
    const day = computeLayers(map(), state, 'mati', undefined, ZERO_BASE);
    expect(day.activity[0]).toBe(0);
    expect(day.cleanliness[2 * 12 + 2]).toBe(70);
    expect(day.cleanliness[0]).toBe(50);
    const night = computeLayers(map(), state, 'nit', undefined, ZERO_BASE);
    expect(night.activity[0]).toBe(8);
    expect(night.accessibility[0]).toBe(62);
    state.time.day = 5; state.time.dayOfWeek = 5;
    expect(computeLayers(map(), state, 'mati', undefined, ZERO_BASE).activity[0]).toBe(15);
  });
  it('applies saved resolution effects and clamps only after summing sources', () => {
    const state = emptyGame();
    state.resolvedConflicts.push({ conflict: config.scriptedConflicts[0], day: 0, resolution: {
      summary: 'Mesura', impacts: [], headline: null, resolved: true, layerEffects: [
        { layer: 'noise', center: { x: 1, y: 1 }, radius: 0, delta: -50, periods: ['nit'] },
        { layer: 'noise', center: { x: 1, y: 1 }, radius: 0, delta: 70, periods: ['nit'] },
        { layer: 'light', center: { x: 1, y: 1 }, radius: 1, delta: 200, periods: ['nit'] },
      ],
    } });
    const night = computeLayers(map(), state, 'nit', undefined, ZERO_BASE);
    expect(night.noise[13]).toBe(20);
    expect(night.light[13]).toBe(100);
    expect(computeLayers(map(), state, 'mati', undefined, ZERO_BASE).noise[13]).toBe(0);
  });
  it('averages samples, ignores invalid cells and supports base overrides', () => {
    const grid = computeLayers(map(), emptyGame(), 'mati', config, { base: { light: 20 } });
    const samples = sampleLayers(grid, [{ x: 0, y: 0 }, { x: 4, y: 4 }, { x: -1, y: 0 }, { x: 1.5, y: 0 }]);
    expect(samples.light).toBe(20);
    expect(samples.cleanliness).toBe(50);
    expect(Object.values(sampleLayers(grid, []))).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it('recalculates 64 x 48 with 300 sources under 10 ms on average', () => {
    const large = map(64, 48);
    const state = emptyGame();
    state.items = Array.from({ length: 300 }, (_, i) => ({ uid: `source-${i}`, itemId: i % 2 ? 'event_stage' : 'streetlight',
      cell: { x: i * 7 % 64, y: i * 11 % 48 } }));
    for (let i = 0; i < 20; i++) computeLayers(large, state, 'nit');
    const times = Array.from({ length: 100 }, () => {
      const start = performance.now();
      computeLayers(large, state, 'nit');
      return performance.now() - start;
    }).sort((a, b) => a - b);
    const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
    console.info(`computeLayers: mean=${mean.toFixed(3)} ms, p95=${times[94].toFixed(3)} ms, max=${times[99].toFixed(3)} ms (300 sources, 64x48)`);
    expect(mean).toBeLessThan(10);
    expect(times[94]).toBeLessThan(10);
  });
});

describe('persistence', () => {
  it('loads older saves without busLines, groupModifiers or incomeModifiers', () => {
    const state = createGame(map());
    const old = JSON.parse(serialize(state)) as Record<string, unknown>;
    delete old.busLines; delete old.groupModifiers; delete old.incomeModifiers;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.busLines).toEqual([]);
    expect(loaded.groupModifiers).toEqual({});
    expect(loaded.incomeModifiers).toEqual([]);
  });
  it('roundtrips all contract state through JSON and injected storage', () => {
    const state = createGame(map());
    buyItem(state, 'bin', { x: 3, y: 2 });
    activatePolicy(state, 'zone_30'); skipToPeriod(state, 'nit');
    expect(deserialize(serialize(state))).toEqual(state);
    const target = storage();
    expect(loadGame(target)).toBeNull();
    saveGame(target, state);
    const loaded = loadGame(target)!;
    expect(loaded).toEqual(state);
    loaded.items[0].cell.x = 8;
    expect(state.items[0].cell.x).toBe(4);
  });
  it('rejects unsupported versions, malformed saves and non-finite values', () => {
    for (const json of ['{', 'null', '{}', '{"version":2}', JSON.stringify({ ...emptyGame(), money: 'bad' })]) {
      expect(() => deserialize(json)).toThrow();
      expect(loadGame({ getItem: () => json, setItem: () => {} })).toBeNull();
    }
    const state = emptyGame();
    state.money = NaN;
    expect(() => serialize(state)).toThrow();
    const badTime = emptyGame(); badTime.time.period = 'nit';
    expect(() => deserialize(JSON.stringify(badTime))).toThrow();
  });
  it('propagates storage failures so UI can report them', () => {
    const target: SaveStorage = { getItem: () => { throw new Error('Storage denied'); }, setItem: () => { throw new Error('Quota exceeded'); } };
    expect(() => saveGame(target, emptyGame())).toThrow('Quota exceeded');
    expect(() => loadGame(target)).toThrow('Storage denied');
  });
});

describe('event facade', () => {
  it('emits successful action events, records decisions and permits construction in pause', () => {
    const bus = new EventBus();
    const engine = new Engine(map(), config, bus);
    const events: string[] = [];
    bus.on('constructionCompleted', item => events.push(`built:${item.itemId}`));
    bus.on('constructionRemoved', () => events.push('removed'));
    bus.on('roadDrawn', () => events.push('road'));
    bus.on('policyActivated', () => events.push('policy:on'));
    bus.on('policyDeactivated', () => events.push('policy:off'));
    engine.pause('decision');
    const item = engine.buyItem('bin', { x: 1, y: 1 })!;
    engine.removeItem(item.uid); engine.removeItem(item.uid);
    engine.buyRoad('carrer', [{ x: 1, y: 1 }]);
    engine.activatePolicy('zone_30'); engine.deactivatePolicy('zone_30');
    engine.buyItem('unknown', { x: 1, y: 1 });
    expect(events).toEqual(['built:bin', 'removed', 'road', 'policy:on', 'policy:off']);
    expect(engine.state.decisions).toHaveLength(5);
    expect(engine.computeLayers().width).toBe(12);
    engine.dispose();
  });
  it('integrates income at speed, stops when paused, and emits every period in order', () => {
    const engine = new Engine(map());
    const periods: string[] = [];
    let ticks = 0;
    engine.bus.on('periodChanged', event => periods.push(event.current));
    engine.bus.on('timeTick', () => ticks++);
    const comparison = new Engine(map());
    for (let i = 0; i < 120; i++) comparison.advance(1);
    engine.setSpeed(4); engine.advance(30);
    expect(engine.state.money).toBeCloseTo(comparison.state.money);
    expect(periods).toEqual(['tarda', 'nit']);
    engine.pause('decision'); const before = engine.state.money;
    engine.advance(60);
    expect(engine.state.money).toBe(before);
    expect(ticks).toBe(2);
  });
  it('integrates scheduled policy maintenance across boundaries, including skipped time', () => {
    const engine = new Engine(map());
    engine.state.buildings = []; engine.state.roads = []; engine.state.items = [];
    engine.activatePolicy('street_educators');
    engine.bus.emit('skipToPeriod', 'matinada');
    expect(engine.state.money).toBeCloseTo(4940);
    engine.advance(60);
    expect(engine.state.money).toBeCloseTo(4880);
  });
  it('a conflict slows down to ×1 without pausing; the assembly pauses; a manual pause stays (task 030)', () => {
    const engine = new Engine(map());
    const conflict = config.scriptedConflicts[0];
    const speeds: number[] = [];
    engine.bus.on('speedChanged', speed => speeds.push(speed));
    engine.setSpeed(4);
    engine.bus.emit('conflictOpened', conflict);
    expect(engine.state.time.speed).toBe(1);
    expect(engine.advance(1).gameSeconds).toBeGreaterThan(0);
    engine.bus.emit('assemblyOpened', { conflictId: conflict.id });
    expect(engine.state.time.speed).toBe(0);
    engine.bus.emit('assemblyClosed', { conflictId: conflict.id, outcome: 'consens' });
    expect(engine.state.time.speed).toBe(1);
    engine.bus.emit('conflictResolved', { conflictId: conflict.id,
      resolution: { summary: '', impacts: [], layerEffects: [], headline: null, resolved: true } });
    expect(engine.state.time.speed).toBe(1);
    expect(speeds).toEqual([4, 1, 0, 1]);
    // A manual pause is not undone by a conflict, and ×1 is not raised.
    engine.setSpeed(0); engine.bus.emit('conflictOpened', conflict); expect(engine.state.time.speed).toBe(0);
    engine.setSpeed(1); engine.bus.emit('conflictOpened', conflict); expect(engine.state.time.speed).toBe(1);
    // While a decision modal pauses the game, the speed to restore is lowered instead.
    engine.setSpeed(4); engine.pause('decision'); engine.bus.emit('conflictOpened', conflict); engine.resume('decision');
    expect(engine.state.time.speed).toBe(1);
    engine.dispose();
  });
  it('emits saved/loaded events and leaves state intact on failed loading', () => {
    const engine = new Engine(map());
    const target = storage();
    const events: string[] = [];
    engine.bus.on('gameSaved', () => events.push('saved'));
    engine.bus.on('gameLoaded', () => events.push('loaded'));
    engine.saveGame(target); engine.state.money = 0;
    expect(engine.loadGame(target)).toBe(true);
    expect(engine.state.money).toBe(5000);
    expect(engine.loadGame(storage())).toBe(false);
    expect(engine.state.money).toBe(5000);
    expect(events).toEqual(['saved', 'loaded']);
  });
});
