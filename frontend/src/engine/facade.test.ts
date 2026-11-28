import { describe, expect, it, vi } from 'vitest';
import type { Impact, MapData } from '../core/contracts';
import { Engine, defaultConfig } from './index';

function engine() {
  const map: MapData = { width: 8, height: 8, tiles: Array(64).fill('grass'), initialRoads: [
    { cell: { x: 1, y: 3 }, type: 'carrer', bikeLane: false }, { cell: { x: 2, y: 3 }, type: 'carrer', bikeLane: true },
    { cell: { x: 3, y: 3 }, type: 'vianants', bikeLane: false },
  ], initialItems: [], initialBuildings: [], landmarks: [], districts: [], riverPath: [] };
  return new Engine(map, { ...defaultConfig, protagonists: [] });
}
describe('connected city facade', () => {
  it('forwards bridge cells and rejects an unaffordable crossing atomically', () => {
    const game = engine(); const drawn = vi.fn(); game.bus.on('roadDrawn', drawn);
    const cells = [{ x: 4, y: 3 }, { x: 5, y: 3 }];
    expect(game.buyRoad('carrer', cells, [cells[1]])).toHaveLength(2);
    expect(game.state.money).toBe(3480); expect(drawn).toHaveBeenCalledTimes(1);
    game.state.money = 1519; const original = structuredClone(game.state);
    expect(game.buyRoad('carrer', [{ x: 6, y: 3 }, { x: 7, y: 3 }], [{ x: 7, y: 3 }])).toBeNull();
    expect(game.state).toEqual(original);
  });
  it('uses the actual saved bus line count in breakdown and elapsed maintenance', () => {
    const game = engine(); const baseline = game.getEconomy().maintenance;
    game.state.busLines = [1, 2].map(id => ({ id: String(id), name: `Línia ${id}`, stops: [], path: [] }));
    expect(game.getEconomy().maintenance).toBeCloseTo(baseline + 0.4);
    expect(game.getEconomy({ busLineCount: 999 }).maintenance).toBeCloseTo(baseline + 0.4);
    const before = game.state.money, net = game.getEconomy().net;
    game.advance(2); expect(game.state.money).toBeCloseTo(before + 2 * net);
  });
  it('buys new bike cells once, preserving old lanes and emitting one road event', () => {
    const game = engine(); const drawn = vi.fn(); game.bus.on('roadDrawn', drawn);
    expect(game.addBikeLane([{ x: 1, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }])).toHaveLength(1);
    expect(game.state.money).toBe(4985); expect(game.state.roads[0].bikeLane).toBe(true);
    expect(game.state.decisions.at(-1)?.kind).toBe('buyBikeLane'); expect(drawn).toHaveBeenCalledTimes(1);
    const previous = structuredClone(game.state);
    expect(game.addBikeLane([{ x: 1, y: 3 }])).toBeNull(); expect(game.state).toEqual(previous);
  });
  it('rejects invalid, pedestrian or unaffordable bike drags without partial changes', () => {
    const game = engine();
    for (const cells of [[], [{ x: 1, y: 3 }, { x: 3, y: 3 }], [{ x: 1, y: 3 }, { x: 7, y: 7 }]]) {
      const before = structuredClone(game.state); expect(game.addBikeLane(cells)).toBeNull(); expect(game.state).toEqual(before);
    }
    game.state.money = 14; const before = structuredClone(game.state);
    expect(game.addBikeLane([{ x: 1, y: 3 }])).toBeNull(); expect(game.state).toEqual(before);
  });
  it('annotates only the last decision and copies impacts defensively', () => {
    const game = engine(); expect(game.annotateLastDecision([])).toBe(false);
    game.buyItem('bench', { x: 0, y: 3 }); game.buyItem('bin', { x: 0, y: 4 });
    const impacts: Impact[] = [{ target: { kind: 'colectivo', id: 'joves' }, delta: 1.5, memory: null }];
    expect(game.annotateLastDecision(impacts)).toBe(true); impacts[0].delta = 99;
    expect(game.state.decisions[0].impacts).toEqual([]); expect(game.state.decisions[1].impacts[0].delta).toBe(1.5);
  });
});
