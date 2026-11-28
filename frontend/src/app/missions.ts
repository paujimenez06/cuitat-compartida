import { missions as defaultMissions } from '../config';
import type { GameState, Mission, ZoneType } from '../core/contracts';
import type { Engine } from '../engine';
import { population } from '../engine';
import { isUnlocked } from './build';

/**
 * Task 015: short tutorial missions (config/missions.json). They advance only through real game
 * events (the same bus every module uses), give a small reward and are saved in the game state.
 */

export interface MissionView { mission: Mission; progress: number; count: number; locked: boolean; position: number; total: number }

const stateOf = (state: GameState) => (state.missions ??= { index: 0, progress: 0, done: [] });

export function currentMission(state: GameState, list: readonly Mission[] = defaultMissions): MissionView | null {
  const missions = stateOf(state);
  const mission = list[missions.index];
  if (!mission) return null;
  return { mission, progress: missions.progress, count: mission.goal.count ?? 1,
    locked: !isUnlocked(mission.unlockMilestone, state.milestone), position: missions.index + 1, total: list.length };
}

export interface MissionTracker { current(): MissionView | null; dispose(): void }

export function trackMissions(engine: Engine, onChange: (completed: Mission | null) => void,
  list: readonly Mission[] = defaultMissions): MissionTracker {
  const bus = engine.bus;
  const zoneCounts = () => {
    const counts: Record<ZoneType, number> = { residential: 0, commercial: 0, work: 0 };
    for (const zone of engine.state.zones) counts[zone.type]++;
    return counts;
  };
  let lastZones = zoneCounts();

  const advance = (kind: Mission['goal']['kind'], amount = 1, target?: string, absolute = false): void => {
    const view = currentMission(engine.state, list);
    if (!view || view.locked || view.mission.goal.kind !== kind) return;
    if (view.mission.goal.target && view.mission.goal.target !== target) return;
    const missions = stateOf(engine.state);
    const next = absolute ? Math.max(missions.progress, amount) : missions.progress + amount;
    if (next === missions.progress) return;
    missions.progress = Math.min(view.count, next);
    if (missions.progress < view.count) { onChange(null); return; }
    // Done: reward, record and move on.
    engine.state.money += view.mission.reward;
    missions.done.push(view.mission.id);
    missions.index++;
    missions.progress = 0;
    engine.state.decisions.push({ id: `mission-${view.mission.id}`, day: engine.state.time.day, kind: 'mission',
      summary: `Missió: ${view.mission.title}`, impacts: [] });
    bus.emit('missionCompleted', { missionId: view.mission.id, reward: view.mission.reward });
    onChange(view.mission);
    // The next mission may already be fulfilled (e.g. population).
    checkPopulation();
  };
  const checkPopulation = (): void => advance('reachPopulation', population(engine.state), undefined, true);

  const off = [
    bus.on('roadDrawn', ({ roads }) => advance('buildRoad', roads.length)),
    bus.on('zonePainted', () => {
      const now = zoneCounts();
      for (const type of ['residential', 'commercial', 'work'] as const)
        if (now[type] > lastZones[type]) advance('paintZone', now[type] - lastZones[type], type);
      lastZones = now;
    }),
    bus.on('constructionCompleted', item => advance('buildItem', 1, item.itemId)),
    bus.on('layerSelected', layer => { if (layer) advance('openLayer', 1, layer); }),
    bus.on('conflictResolved', () => advance('resolveConflict')),
    bus.on('policyActivated', active => advance('activatePolicy', 1, active.id)),
    bus.on('taxesChanged', () => advance('setTaxes')),
    bus.on('busLineCreated', () => advance('createBusLine')),
    bus.on('protagonistOpened', ({ protagonistId }) => advance('talkToProtagonist', 1, protagonistId)),
    bus.on('walkCompleted', () => advance('walk')),
    bus.on('periodChanged', checkPopulation),
    bus.on('milestoneReached', () => onChange(null)),
    bus.on('gameLoaded', () => { lastZones = zoneCounts(); onChange(null); }),
  ];
  return { current: () => currentMission(engine.state, list), dispose: () => off.forEach(stop => stop()) };
}
