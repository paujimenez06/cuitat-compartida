// Task 036: the engine computes layers and satisfaction only when something changed — and the numbers stay the same.
import { describe, expect, it } from 'vitest';
import { map } from '../config';
import demoSave from '../demo/demo-save.json';
import { Engine, INDICATOR_REFRESH_GAME_SECONDS, computeIndicators } from '.';

const demoEngine = (): Engine => {
  const engine = new Engine(structuredClone(map));
  engine.loadGame({ getItem: () => JSON.stringify(demoSave), setItem: () => {} });
  engine.setSpeed(1);
  return engine;
};
const fresh = (engine: Engine) => computeIndicators(engine.map, engine.state, engine.config, { busLineCount: engine.state.busLines.length });

describe('engine performance (task 036)', () => {
  it('60 frames without changes compute the layer indicators at most once', () => {
    const engine = demoEngine();
    engine.advance(1 / 60);
    const before = engine.stats.layerIndicatorPasses;
    for (let frame = 0; frame < 60; frame++) engine.advance(1 / 60);
    expect(engine.stats.layerIndicatorPasses - before).toBeLessThanOrEqual(1);
    engine.dispose();
  });

  it('a change invalidates the cache at once: the next indicators already include it', () => {
    const engine = demoEngine();
    engine.advance(1 / 60);
    const home = engine.state.protagonists[0].home;
    const spot = [{ x: home.x + 1, y: home.y }, { x: home.x - 1, y: home.y }, { x: home.x, y: home.y + 1 }, { x: home.x, y: home.y - 1 }]
      .find(cell => engine.buyItem('terrace', cell)) ?? null;
    engine.advance(1 / 60);
    expect(engine.state.indicators).toEqual(fresh(engine));
    if (spot) expect(engine.state.items.some(item => item.itemId === 'terrace')).toBe(true);
    engine.dispose();
  });

  it('5 buildingsChanged in the same frame cause a single satisfaction recalculation', () => {
    const engine = demoEngine();
    engine.advance(1 / 60);
    const before = engine.stats.targetPasses;
    for (let i = 0; i < 5; i++) engine.bus.emit('buildingsChanged', { buildings: engine.state.buildings });
    engine.advance(1 / 60);
    expect(engine.stats.targetPasses - before).toBe(1);
    engine.dispose();
  });

  it('the cached indicators equal the uncached ones while time runs, and refresh at least every few game seconds', () => {
    const engine = demoEngine();
    for (let step = 0; step < 4; step++) {
      for (let frame = 0; frame < 30; frame++) engine.advance(1 / 60);
      // Layer-based values may be up to INDICATOR_REFRESH_GAME_SECONDS old, but nothing changed the city here.
      expect(engine.state.indicators).toEqual(fresh(engine));
    }
    const passes = engine.stats.layerIndicatorPasses;
    engine.advance(INDICATOR_REFRESH_GAME_SECONDS + 0.01);
    expect(engine.stats.layerIndicatorPasses).toBeGreaterThan(passes);
    engine.dispose();
  });
});
