import { describe, expect, it } from 'vitest';
import * as config from '../config';
import { COLECTIVOS, type ColectivoScores, type GameState, type LayerValues, type MapData, type NeedWeights } from '../core/contracts';
import { BASE_LAYERS, Engine, applyHappiness, computeHappiness, computeIndicators, computeLayers, computeTargets, createGame,
  createSatisfactionEvaluator, forecastBuild, needsFromLayers, perspectiveHeatmap, populationByGroup,
  protagonistModifier, RESIDENT_SHARES, sampleLayers, smooth, weightedSatisfaction, type EngineConfig } from './index';

function map(width = 12, height = 8): MapData {
  return { width, height, tiles: Array(width * height).fill('grass'), initialRoads: [], initialItems: [],
    initialBuildings: [{ uid: 'home', cell: { x: 4, y: 4 }, zone: 'residential', density: 1, residents: 100,
      jobs: 0, occupancy: 1, satisfaction: 50 }], districts: [], landmarks: [], riverPath: [] };
}
function state(source = map()): GameState {
  const game = createGame(source);
  game.protagonists = [];
  return game;
}
const scores = (value: number) => Object.fromEntries(COLECTIVOS.map(id => [id, value])) as ColectivoScores;
const uniform: LayerValues = { noise: 20, light: 80, activity: 40, cleanliness: 60, accessibility: 70, traffic: 30 };
function uniformConfig(): EngineConfig {
  // Buildings stay silent so the uniform policy alone sets every layer.
  const catalog = config.catalog.map(item => ['residential', 'commercial', 'work'].includes(item.id) ? { ...item, effects: [] } : item);
  return { ...config, catalog, protagonists: [], policies: [{ id: 'uniform', name: 'Prova', costPerMinute: 60, incomePerMinute: 0,
    unlockMilestone: 'poble', weekdays: [0, 1, 2, 3, 4, 5, 6], periods: ['mati', 'tarda', 'nit', 'matinada'],
    effects: { delayDays: 0, incidentMultiplier: 1, groupDeltas: {}, indicatorDeltas: {},
      layers: Object.entries(uniform).map(([layer, value]) => ({ layer: layer as keyof LayerValues,
        delta: value - BASE_LAYERS[layer as keyof LayerValues],
        radius: 1, periods: ['mati', 'tarda', 'nit', 'matinada'] })) } }] };
}

describe('provisional population', () => {
  it('preserves residential totals and adds occupied commercial jobs at the shop', () => {
    const game = state();
    game.buildings.push({ ...game.buildings[0], uid: 'shop', zone: 'commercial', residents: 0, jobs: 20, occupancy: 0.5, cell: { x: 6, y: 4 } });
    const population = populationByGroup(game);
    expect(Object.values(RESIDENT_SHARES).reduce((sum, share) => sum + share, 0)).toBeCloseTo(1);
    for (const id of COLECTIVOS) expect(population[id][0].people).toBeCloseTo(100 * RESIDENT_SHARES[id]);
    expect(population.comerciants[1]).toEqual({ cell: { x: 6, y: 4 }, people: 10 });
    population.joves[0].cell.x = 999;
    expect(game.buildings[0].cell.x).toBe(4);
  });
});

describe('needs and satisfaction', () => {
  it('implements all six needs, amplified night noise and fixed daytime safety', () => {
    expect(needsFromLayers(uniform, 'mati')).toEqual({ quiet: 80, safety: 70, activity: 40, cleanliness: 60, accessibility: 70, mobility: 85 });
    expect(needsFromLayers(uniform, 'tarda').safety).toBe(70);
    expect(needsFromLayers(uniform, 'nit').quiet).toBe(70);
    expect(needsFromLayers(uniform, 'matinada').safety).toBe(76);
    expect(needsFromLayers({ ...uniform, noise: 90, activity: 100 }, 'nit').quiet).toBe(0);
    expect(needsFromLayers({ ...uniform, activity: 100 }, 'nit').safety).toBe(86);
  });
  it('samples home radius 2 and district routes with the configured weights', () => {
    const source = map();
    source.districts = [{ id: 'district', name: 'Barri', bank: 'a', cells: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 4, y: 4 }] }];
    const game = state(source);
    const grid = computeLayers(source, game, 'mati');
    grid.activity.fill(0); grid.activity[0] = 100; grid.activity[1] = 80; grid.activity[4 * 12 + 4] = 40;
    const evaluator = createSatisfactionEvaluator(source, game, 'mati', config, grid);
    expect(evaluator.at({ x: 4, y: 4 }).activity).toBeCloseTo(0.6 * (40 / 13) + 0.4 * (220 / 3));
    const snapshot = JSON.stringify(game);
    computeTargets(source, game);
    expect(JSON.stringify(game)).toBe(snapshot);
  });
  it('uses radius 6 when no district contains the home, including map edges', () => {
    const source = map(); const game = state(source);
    const grid = computeLayers(source, game, 'mati');
    for (let i = 0; i < grid.activity.length; i++) grid.activity[i] = i;
    const evaluator = createSatisfactionEvaluator(source, game, 'mati', config, grid);
    const cells = Array.from({ length: source.width * source.height }, (_, i) => ({ x: i % source.width, y: Math.floor(i / source.width) }));
    const expected = (radius: number) => sampleLayers(grid, cells.filter(cell => Math.hypot(cell.x, cell.y) <= radius)).activity;
    expect(evaluator.at({ x: 0, y: 0 }).activity).toBeCloseTo(expected(2) * 0.6 + expected(6) * 0.4);
  });
  it('always evaluates women at night, including protagonists in that group', () => {
    const game = state();
    const laia = structuredClone(config.protagonists.find(person => person.id === 'laia')!);
    laia.home = { x: 4, y: 4 }; game.protagonists.push(laia);
    game.items.push({ uid: 'lamp', itemId: 'streetlight', cell: { x: 4, y: 4 } });
    const day = computeTargets(map(), game, 'mati');
    const night = computeTargets(map(), game, 'nit');
    expect(day.byGroup.dones_nit).toBe(night.byGroup.dones_nit);
    expect(day.byProtagonist.laia).toBe(night.byProtagonist.laia);
    expect(day.byGroup.families).not.toBe(night.byGroup.families);
  });
  it('clips combined protagonist AI and memory effects to ±15 and final scores to 0–100', () => {
    const game = state();
    const person = structuredClone(config.protagonists[0]); person.home = { x: 4, y: 4 };
    game.protagonists = [person];
    const baseline = computeTargets(map(), game).byProtagonist[person.id];
    person.aiModifier = 12;
    person.memory = [{ id: 'm', day: 0, text: 'Acord', modifier: 10, causeId: 'assembly' }];
    expect(protagonistModifier(person)).toBe(15);
    expect(computeTargets(map(), game).byProtagonist[person.id]).toBeCloseTo(baseline + 15);
    person.aiModifier = -30; person.memory[0].modifier = 3;
    expect(protagonistModifier(person)).toBe(-15);
    expect(computeTargets(map(), game).byProtagonist[person.id]).toBeCloseTo(baseline - 15);
    const onlyQuiet: NeedWeights = { quiet: 1, safety: 0, activity: 0, accessibility: 0, cleanliness: 0, mobility: 0 };
    person.needs = onlyQuiet; person.aiModifier = 100;
    expect(computeTargets(map(), game).byProtagonist[person.id]).toBe(100);
  });
  it('weights group scores by people at different homes and commercial workplaces', () => {
    const game = state();
    game.buildings.push({ ...game.buildings[0], uid: 'second', residents: 300, cell: { x: 9, y: 4 } });
    game.items.push({ uid: 'park', itemId: 'small_park', cell: { x: 9, y: 4 } });
    const evaluator = createSatisfactionEvaluator(map(), game, 'mati');
    const target = computeTargets(map(), game);
    const weights = config.colectivos.find(group => group.id === 'joves')!.weights;
    expect(target.byGroup.joves).toBeCloseTo((weightedSatisfaction(evaluator.at({ x: 4, y: 4 }), weights)
      + 3 * weightedSatisfaction(evaluator.at({ x: 9, y: 4 }), weights)) / 4);
    expect(target.groupPeople.joves).toBe(48);
    expect(target.buildings.home).not.toBe(target.buildings.second);
    applyHappiness(game, target, 0, config, true);
    expect(game.buildings[1].satisfaction).toBe(target.buildings.second);
  });
  it('smooths in game time, is frame independent and stays fixed at dt=0', () => {
    const full = smooth(20, 80, 3);
    expect(full).toBeCloseTo(80 - 60 / Math.E);
    expect(smooth(smooth(20, 80, 1), 80, 2)).toBeCloseTo(full);
    expect(smooth(20, 80, 0)).toBe(20);
    expect(smooth(20, 80, 1, 0)).toBe(80);
    expect(() => smooth(20, 80, -1)).toThrow();
  });
});

describe('happiness and city indicators', () => {
  it('weights every protagonist as three people in the general happiness', () => {
    const targets = computeTargets(map(), state());
    targets.byGroup = scores(40); targets.groupPeople = scores(0); targets.groupPeople.joves = 9;
    targets.byProtagonist = { montse: 80 };
    expect(computeHappiness(targets).general).toBe(50);
    expect(computeHappiness(targets).byProtagonist).toEqual({ montse: 80 });
    targets.groupPeople.joves = 0; targets.byProtagonist = {};
    expect(computeHappiness(targets).general).toBe(50);
  });
  it('implements all nine indicator formulas and clamps penalties', () => {
    const source = map(); const game = state(source); const settings = uniformConfig();
    source.tiles[0] = 'park';
    game.activePolicies = [{ id: 'uniform', scope: { kind: 'city' } }];
    game.roads = [{ cell: { x: 1, y: 1 }, type: 'vianants', bikeLane: false }];
    // Exclude road catalog emissions for a uniform analytical fixture.
    settings.catalog = [];
    game.happiness = { general: 70, byGroup: { ...scores(60), joves: 30 }, byProtagonist: {} };
    game.activeConflicts = [config.scriptedConflicts[0], config.scriptedConflicts[1]];
    game.protests = [{ id: 'p', petitionId: 'petition', colectivo: 'joves', cells: [], remainingGameSeconds: 30 }];
    const result = computeIndicators(source, game, settings);
    expect(result).toEqual({ coexistence: 50, perceivedSafety: 76, noise: 20, cleanliness: 60,
      mobility: 85, inclusion: 30, publicSpaceUse: 40, activity: 40, cost: expect.closeTo(100 * 1.006 / 3.6, 6) });
    game.happiness.general = 1;
    expect(computeIndicators(source, game, settings).coexistence).toBe(0);
  });
  it('falls back to streets for public use and handles a city without homes or streets', () => {
    const source = map(); const game = state(source); const settings = uniformConfig();
    game.activePolicies = [{ id: 'uniform', scope: { kind: 'city' } }];
    game.roads = [{ cell: { x: 1, y: 1 }, type: 'carrer', bikeLane: false }];
    expect(computeIndicators(source, game, settings).publicSpaceUse).toBe(40);
    game.buildings = []; game.roads = [];
    const result = computeIndicators(source, game, settings);
    expect(result.activity).toBe(0); expect(result.perceivedSafety).toBe(0); expect(result.cost).toBe(100);
    expect(Object.values(result).every(Number.isFinite)).toBe(true);
  });
  it('initializes real happiness, uses it for money, and refreshes targets after every action', () => {
    const source = map();
    // Every wealth level pays the base tax here (wealth taxes are tested in land.test.ts).
    const settings = { ...config, protagonists: [], balance: { ...config.balance, land: { ...config.balance.land, wealthTax: { baixa: 1, mitjana: 1, alta: 1 } } } };
    const engine = new Engine(source, settings);
    const initial = computeHappiness(computeTargets(source, engine.state), settings);
    expect(engine.state.happiness).toEqual(initial);
    expect(engine.getEconomy().income).toBeCloseTo(3 * (0.5 + initial.general / 100));
    const targetBefore = engine.targets.byGroup.joves;
    let events = 0; engine.bus.on('happinessUpdated', () => events++);
    const item = engine.buyItem('small_park', { x: 4, y: 4 })!;
    expect(engine.targets.byGroup.joves).toBeGreaterThan(targetBefore);
    const current = engine.state.happiness.byGroup.joves;
    engine.advance(3);
    expect(engine.state.happiness.byGroup.joves).toBeGreaterThan(current);
    engine.removeItem(item.uid);
    expect(engine.targets.byGroup.joves).toBeCloseTo(targetBefore);
    engine.buyRoad('carrer', [{ x: 4, y: 3 }]);
    const roadTargets = engine.targets.byGroup.gent_gran;
    engine.activatePolicy('zone_30');
    expect(engine.targets.byGroup.gent_gran).toBeGreaterThan(roadTargets);
    engine.deactivatePolicy('zone_30');
    expect(engine.targets.byGroup.gent_gran).toBeCloseTo(roadTargets);
    expect(events).toBeGreaterThanOrEqual(6);
  });
  it('records exactly one independent happiness snapshot per crossed day, including skips', () => {
    const engine = new Engine(map());
    engine.advance(240 * 3 + 1);
    expect(engine.state.happinessHistory.map(entry => entry.day)).toEqual([0, 1, 2, 3]);
    engine.advance(1); engine.skipToPeriod('mati');
    expect(engine.state.happinessHistory.map(entry => entry.day)).toEqual([0, 1, 2, 3, 4]);
    const original = engine.state.happinessHistory[0].happiness.general;
    engine.state.happiness.general = 0;
    expect(engine.state.happinessHistory[0].happiness.general).toBe(original);
  });
});

describe('forecasts and perspectives', () => {
  it('predicts opposite terrace impacts for young and older residents without mutating state', () => {
    const source = map(); const game = state(source);
    game.time.period = 'nit'; game.time.dayProgress = 0.5;
    game.protagonists = config.protagonists.slice(0, 2).map(person => ({ ...structuredClone(person), home: { x: 4, y: 4 } }));
    const before = JSON.stringify(game);
    const result = forecastBuild(source, game, { kind: 'placeItem', itemId: 'terrace', cell: { x: 4, y: 4 } });
    expect(result.valid).toBe(true);
    expect(result.byGroup.joves).toBeGreaterThan(0);
    expect(result.byGroup.gent_gran).toBeLessThan(0);
    expect(result.byProtagonist.pau).toBeGreaterThan(0);
    expect(result.byProtagonist.montse).toBeLessThan(0);
    expect(JSON.stringify(game)).toBe(before);
    game.items.push({ uid: 'terrace', itemId: 'terrace', cell: { x: 4, y: 4 } });
    expect(forecastBuild(source, game, { kind: 'removeItem', uid: 'terrace' }).byGroup.gent_gran).toBeGreaterThan(0);
  });
  it('previews roads/policies and returns zero deltas for a financially invalid action', () => {
    const source = map(); const game = state(source);
    expect(forecastBuild(source, game, { kind: 'drawRoad', itemId: 'carrer', cells: [{ x: 4, y: 4 }] }).byGroup.gent_gran).toBeLessThan(0);
    expect(forecastBuild(source, game, { kind: 'activatePolicy', id: 'night_bus' }).byGroup.dones_nit).toBeGreaterThan(0);
    game.money = 0;
    const result = forecastBuild(source, game, { kind: 'placeItem', itemId: 'terrace', cell: { x: 4, y: 4 } });
    expect(result.valid).toBe(false); expect(result.byGroup).toEqual(scores(0));
  });
  it('returns correct dimensions, bounds and the same formula as targets at the real home', () => {
    const source = map(); const game = state(source);
    game.items.push({ uid: 'terrace', itemId: 'terrace', cell: { x: 4, y: 4 } });
    const targets = computeTargets(source, game, 'nit');
    const heatmap = perspectiveHeatmap(source, game, { kind: 'colectivo', id: 'joves' }, 'nit');
    expect(heatmap).toMatchObject({ width: 12, height: 8, layer: null, perspective: { kind: 'colectivo', id: 'joves' } });
    expect(heatmap.values).toHaveLength(96);
    expect(heatmap.values.every(value => value >= 0 && value <= 100)).toBe(true);
    expect(heatmap.values[4 * 12 + 4]).toBeCloseTo(targets.byGroup.joves);
    expect(perspectiveHeatmap(source, game, { kind: 'colectivo', id: 'dones_nit' }, 'mati').values)
      .toEqual(perspectiveHeatmap(source, game, { kind: 'colectivo', id: 'dones_nit' }, 'nit').values);
    const person = { ...structuredClone(config.protagonists[0]), home: { x: 4, y: 4 }, aiModifier: 8 };
    game.protagonists.push(person);
    const individual = perspectiveHeatmap(source, game, { kind: 'protagonist', id: person.id }, 'nit');
    expect(individual.values[52]).toBeCloseTo(computeTargets(source, game, 'nit').byProtagonist[person.id]);
    expect(() => perspectiveHeatmap(source, game, { kind: 'protagonist', id: 'missing' }, 'nit')).toThrow();
  });
  // The forecast runs once per tap (4 periods), not per frame; the margin absorbs parallel test runs.
  // Timing test: retried because the full suite runs files in parallel and can slow one run.
  it('meets forecast <60 ms and perspective <50 ms on a 64 x 48 city', { retry: 2 }, () => {
    const source = map(64, 48); const game = state(source);
    game.buildings = Array.from({ length: 200 }, (_, i) => ({ ...source.initialBuildings[0], uid: `home-${i}`,
      cell: { x: i * 3 % 64, y: i * 7 % 48 }, residents: 10 }));
    game.items = Array.from({ length: 300 }, (_, i) => ({ uid: `item-${i}`, itemId: i % 2 ? 'streetlight' : 'small_park', cell: { x: i * 7 % 64, y: i * 11 % 48 } }));
    source.districts = [{ id: 'all', name: 'Barri', bank: 'a', cells: Array.from({ length: 64 * 48 }, (_, i) => ({ x: i % 64, y: Math.floor(i / 64) })) }];
    const runForecast = () => forecastBuild(source, game, { kind: 'placeItem', itemId: 'terrace', cell: { x: 20, y: 20 } });
    const runPerspective = () => perspectiveHeatmap(source, game, { kind: 'colectivo', id: 'joves' }, 'nit');
    for (const [name, run, limit] of [['forecastBuild', runForecast, 60], ['perspectiveHeatmap', runPerspective, 50]] as const) {
      for (let i = 0; i < 5; i++) run();
      const times = Array.from({ length: 20 }, () => { const start = performance.now(); run(); return performance.now() - start; }).sort((a, b) => a - b);
      const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
      console.info(`${name}: mean=${mean.toFixed(3)} ms, p95=${times[18].toFixed(3)} ms, max=${times[19].toFixed(3)} ms (64x48, 200 homes, 300 sources)`);
      expect(mean).toBeLessThan(limit); expect(times[18]).toBeLessThan(limit);
    }
    // Exercise the radius-6 fallback too, which has no reusable district average.
    source.districts = [];
    const start = performance.now(); runPerspective();
    expect(performance.now() - start).toBeLessThan(50);
  });
});
