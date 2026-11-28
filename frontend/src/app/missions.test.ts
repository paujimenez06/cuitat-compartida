import { describe, expect, it } from 'vitest';
import { map, missions } from '../config';
import type { Mission } from '../core/contracts';
import { Engine } from '../engine';
import { currentMission, trackMissions } from './missions';
import { walkRequest, walkRoute, walker, localWalkPoints } from './walk';

const list: Mission[] = [
  { id: 'road', title: 'Carrer', text: '', hint: '', goal: { kind: 'buildRoad', count: 3 }, reward: 100, unlockMilestone: 'poble' },
  { id: 'layer', title: 'Capa', text: '', hint: '', goal: { kind: 'openLayer', target: 'noise' }, reward: 50, unlockMilestone: 'poble' },
  { id: 'later', title: 'Bus', text: '', hint: '', goal: { kind: 'createBusLine' }, reward: 50, unlockMilestone: 'vila' },
];

describe('tutorial missions (task 015)', () => {
  it('the bundled missions use only known goals and real targets', () => {
    const kinds = new Set(['buildRoad', 'paintZone', 'buildItem', 'reachPopulation', 'openLayer', 'resolveConflict',
      'activatePolicy', 'setTaxes', 'createBusLine', 'talkToProtagonist', 'walk']);
    expect(missions.length).toBeGreaterThanOrEqual(10);
    expect(missions.every(mission => kinds.has(mission.goal.kind))).toBe(true);
    expect(new Set(missions.map(mission => mission.id)).size).toBe(missions.length);
  });
  it('advance with real events, reward once and move on; wrong targets do not count', () => {
    const engine = new Engine(map);
    const done: string[] = [];
    const tracker = trackMissions(engine, mission => { if (mission) done.push(mission.id); }, list);
    const money = engine.state.money;
    engine.bus.emit('roadDrawn', { roads: engine.state.roads.slice(0, 2) });
    expect(tracker.current()?.progress).toBe(2);
    engine.bus.emit('roadDrawn', { roads: engine.state.roads.slice(0, 2) });
    expect(done).toEqual(['road']);
    expect(engine.state.money).toBe(money + 100);
    engine.bus.emit('layerSelected', 'light');
    expect(tracker.current()?.mission.id).toBe('layer');
    engine.bus.emit('layerSelected', 'noise');
    expect(done).toEqual(['road', 'layer']);
    // Locked until Vila: events do not count yet.
    expect(tracker.current()?.locked).toBe(true);
    engine.bus.emit('busLineCreated', { lineId: 'l1' });
    expect(engine.state.missions?.progress).toBe(0);
    expect(currentMission(engine.state, list)?.position).toBe(3);
    tracker.dispose();
  });
});

describe('exploratory walk (task 015)', () => {
  it('walks Laia home along real streets with night samples', () => {
    const engine = new Engine(map);
    const person = walker(engine)!;
    expect(person.id).toBe('laia');
    const route = walkRoute(engine, person);
    expect(route.length).toBeGreaterThanOrEqual(3);
    const roads = new Set(engine.state.roads.map(road => `${road.cell.x},${road.cell.y}`));
    expect(route.every(cell => roads.has(`${cell.x},${cell.y}`))).toBe(true);
    const request = walkRequest(engine, person, route);
    expect(request.period).toBe('nit');
    expect(request.route.length).toBeLessThanOrEqual(16);
    expect(request.route.every(sample => sample.visibility >= 0 && sample.visibility <= 100)).toBe(true);
    const points = localWalkPoints(request);
    expect(points.every(point => request.route.some(sample => sample.cell.x === point.cell.x && sample.cell.y === point.cell.y))).toBe(true);
  });
});
