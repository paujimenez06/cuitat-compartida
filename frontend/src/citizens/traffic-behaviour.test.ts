// Task 037: vehicles in their lane, keeping their distance, stopping at red, arriving and starting another trip.
import { describe, expect, it } from 'vitest';
import { map } from '../config';
import type { Cell, GameState } from '../core/contracts';
import { createGame } from '../engine/state';
import { LIGHT_PERIOD, lightColour } from '../sim/roads';
import { createAgentSimulation, type AgentTrafficInput } from './index';

const straight = (y: number, from: number, to: number): Cell[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

function world(withLight: boolean): GameState {
  const state = createGame(map);
  // An east–west street crossing a north–south one at (10, 5).
  state.roads = [...straight(5, 0, 20).map(cell => ({ cell, type: 'carrer' as const, bikeLane: false })),
    ...[3, 4, 6, 7].map(y => ({ cell: { x: 10, y }, type: 'carrer' as const, bikeLane: false }))];
  state.items = withLight ? [{ uid: 'light', itemId: 'semafor', cell: { x: 10, y: 5 } }] : [];
  return state;
}
const cars = (people: number): AgentTrafficInput => ({ period: 'mati', busLines: [], trips: [{ mode: 'car', route: straight(5, 0, 20), people, groupId: null }] });

describe('vehicles behave like traffic', () => {
  it('drive on the right-hand side of the street', () => {
    const simulation = createAgentSimulation(world(false), cars(4), { maximumVisibleAgents: 3 });
    simulation.update(0.5);
    // Heading east on y = 5: the right-hand lane is south of the centre line (y > 5).
    for (const agent of simulation.snapshot()) if (Math.abs(Math.cos(agent.heading)) > 0.99) expect(agent.position.y).toBeGreaterThan(5.1);
  });

  it('never drive through the car ahead in the same lane', () => {
    const simulation = createAgentSimulation(world(false), cars(400), { maximumVisibleAgents: 20 });
    for (let i = 0; i < 200; i++) {
      simulation.update(0.1);
      const list = simulation.snapshot().filter(agent => agent.kind === 'car').sort((a, b) => a.position.x - b.position.x);
      for (let k = 1; k < list.length; k++)
        if (Math.abs(list[k].position.y - list[k - 1].position.y) < 0.05) expect(list[k].position.x - list[k - 1].position.x).toBeGreaterThan(0.25);
    }
  });

  it('stop at a red light and go on green', () => {
    // East–west red from game time 0 for this junction? find a moment when the east–west light is red.
    let start = 0;
    while (lightColour({ x: 10, y: 5 }, 'ew', start) !== 'red') start += 0.25;
    let clock = start;
    const simulation = createAgentSimulation(world(true), cars(4), { maximumVisibleAgents: 1, clock: () => clock });
    let stoppedBeforeLine = false, crossed = false;
    for (let i = 0; i < 40 * LIGHT_PERIOD; i++) {
      simulation.update(0.1); clock += 0.1;
      const [car] = simulation.snapshot();
      if (!car) continue;
      const red = lightColour({ x: 10, y: 5 }, 'ew', clock) === 'red';
      if (red && car.position.x > 8.8 && car.position.x < 9.3) stoppedBeforeLine = true; // front at the stop line
      if (car.position.x > 10.6) crossed = true;
    }
    expect(stoppedBeforeLine).toBe(true);
    expect(crossed).toBe(true);
  });

  it('arrive, disappear for a moment and start another trip', () => {
    const simulation = createAgentSimulation(world(false), cars(4), { maximumVisibleAgents: 1 });
    let hidden = false;
    for (let i = 0; i < 400; i++) { simulation.update(0.1); if (!simulation.snapshot().length) hidden = true; }
    expect(hidden).toBe(true);
    expect(simulation.snapshot().length).toBeLessThanOrEqual(1);
  });

  it('new traffic keeps the movers going instead of restarting all of them', () => {
    const state = world(false);
    const simulation = createAgentSimulation(state, cars(400), { maximumVisibleAgents: 10 });
    simulation.update(1);
    const before = simulation.snapshot().map(agent => ({ ...agent.position }));
    simulation.setTraffic(state, cars(400));
    const after = simulation.snapshot().map(agent => agent.position);
    expect(after.filter((position, i) => before[i] && position.x === before[i].x && position.y === before[i].y).length).toBeGreaterThan(0);
  });
});
