import { describe, expect, it } from 'vitest';
import type { AgentKind, BusLine, Cell } from '../core/contracts';
import { map } from '../config';
import { createGame } from '../engine/state';
import { createAgentSimulation, type AgentTrafficInput } from './index';

function traffic(people = 100): AgentTrafficInput {
  const route: Cell[] = Array.from({ length: 12 }, (_, x) => ({ x, y: 3 }));
  const line: BusLine = { id: 'line', name: 'Línia 1', stops: [route[0], route.at(-1)!], path: [...route, ...route.slice(0, -1).reverse()] };
  return { period: 'mati', busLines: [line], trips: (['pedestrian', 'car', 'bike', 'bus'] as AgentKind[]).map(mode => ({ mode, route, people, groupId: 'joves' })) };
}

describe('visible agent sample', () => {
  it('caps the sample at 150, represents all used modes, and assigns pedestrian groups', () => {
    const state = createGame(map), data = traffic(10000); const simulation = createAgentSimulation(state, data);
    const snapshots = simulation.snapshot();
    // Task 037: vehicles never overlap, so on one short street not all 150 fit at once; the rest wait to set off.
    expect(snapshots.length).toBeLessThanOrEqual(150); expect(snapshots.length).toBeGreaterThan(60);
    expect(new Set(snapshots.map(agent => agent.kind))).toEqual(new Set(['pedestrian', 'car', 'bike', 'bus']));
    expect(snapshots.filter(agent => agent.kind === 'pedestrian').every(agent => agent.groupId === 'joves')).toBe(true);
    expect(createAgentSimulation(state, data, { maximumVisibleAgents: 10 }).snapshot().length).toBeLessThanOrEqual(10);
    expect(createAgentSimulation(state, data, { maximumVisibleAgents: 0 }).snapshot()).toHaveLength(0);
  });
  it('moves smoothly in game time without changing state or snapshot references', () => {
    const state = createGame(map), before = JSON.stringify(state), simulation = createAgentSimulation(state, traffic());
    const a = simulation.snapshot(); simulation.update(0); expect(simulation.snapshot()).toEqual(a);
    simulation.update(0.01); const b = simulation.snapshot();
    expect(a.some((agent, i) => Math.hypot(agent.position.x - b[i].position.x, agent.position.y - b[i].position.y) > 0)).toBe(true);
    expect(a.every((agent, i) => Math.hypot(agent.position.x - b[i].position.x, agent.position.y - b[i].position.y) <= 0.023)).toBe(true);
    expect(b.every(agent => Number.isFinite(agent.heading) && agent.position.x >= 0 && agent.position.x <= 11)).toBe(true);
    expect(b.filter(agent => agent.kind === 'pedestrian').some(agent => Math.abs(agent.position.y - 3) > 0)).toBe(true);
    b[0].position.x = 999; expect(simulation.snapshot()[0].position.x).not.toBe(999);
    expect(JSON.stringify(state)).toBe(before);
    expect(() => simulation.update(-1)).toThrow();
  });
  it('has frame-independent paths and constant-speed buses that dwell one second at stops', () => {
    const state = createGame(map), a = createAgentSimulation(state, traffic()), b = createAgentSimulation(state, traffic());
    a.update(10); for (let i = 0; i < 100; i++) b.update(0.1);
    a.snapshot().forEach((agent, i) => { expect(agent.position.x).toBeCloseTo(b.snapshot()[i].position.x); expect(agent.position.y).toBeCloseTo(b.snapshot()[i].position.y); });
    const busOnly = traffic(); busOnly.trips = [];
    const simulation = createAgentSimulation(state, busOnly, { maximumVisibleAgents: 1 });
    let previous = simulation.snapshot()[0].position, repeated = 0, maxRepeated = 0;
    for (let i = 0; i < 400; i++) {
      simulation.update(0.1); const current = simulation.snapshot()[0].position;
      if (current.x === previous.x) repeated++; else repeated = 0;
      maxRepeated = Math.max(maxRepeated, repeated);
      expect(Math.abs(current.x - previous.x)).toBeLessThanOrEqual(0.161);
      previous = current;
    }
    expect(maxRepeated).toBeGreaterThanOrEqual(8); expect(maxRepeated).toBeLessThanOrEqual(10);
  });
  it('shows fewer agents at dawn, none without trips, and handles long elapsed times', () => {
    const state = createGame(map), data = traffic(10);
    const day = createAgentSimulation(state, data).snapshot().length;
    const night = createAgentSimulation(state, { ...data, period: 'matinada' });
    expect(night.snapshot().length).toBeLessThan(day);
    expect(createAgentSimulation(state, { period: 'mati', trips: [], busLines: [] }).snapshot()).toEqual([]);
    night.update(1e9); expect(night.snapshot().every(agent => Number.isFinite(agent.position.x))).toBe(true);
  });
  it('measures update plus snapshot for 150 visible agents', () => {
    const simulation = createAgentSimulation(createGame(map), traffic(10000));
    for (let i = 0; i < 100; i++) { simulation.update(1/60); simulation.snapshot(); }
    const start = performance.now();
    for (let i = 0; i < 1000; i++) { simulation.update(1/60); simulation.snapshot(); }
    const mean = (performance.now() - start) / 1000;
    console.info(`agents.update + snapshot: mean=${mean.toFixed(4)} ms (150 agents, 1000 frames)`);
    expect(mean).toBeLessThan(5);
  });
});
