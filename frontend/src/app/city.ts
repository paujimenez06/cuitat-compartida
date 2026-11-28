import type { AgentSnapshot, ViewAdapter } from '../core/contracts';
import type { Engine } from '../engine';
import { createTrafficSimulation, growthTick, resetGrowth, type TrafficGrid } from '../sim';
import { createAgentSimulation, type AgentSimulation } from '../citizens';
import { visitorsMultiplier } from '../engine/calendar';

/** Coordinates existing modules. The engine clock remains the only source of elapsed game time. */
/** `softRefreshMs` (task 037): how long building growth may wait before traffic is recomputed (0 = at once). */
/** `reducedMotion`: freeze the visible agents — a fixed choice or one read every tick (Ajustos can change it mid-game). */
export function createCity(engine: Engine, view: Pick<ViewAdapter, 'setAgents'>, changed: () => void = () => {},
  reducedMotion: boolean | (() => boolean) = false,
  { softRefreshMs = 1500 }: { softRefreshMs?: number } = {}) {
  let controller = createTrafficSimulation(engine.map);
  let traffic: TrafficGrid | null = null;
  let agents: AgentSimulation | null = null;
  let dirty = true;
  let snapshots: AgentSnapshot[] = [];
  const now = () => (engine.state.time.day + engine.state.time.dayProgress) * engine.config.balance.time.daySeconds;
  let last = now();
  // Task 037: growth changes buildings often; recompute traffic at most every `softRefreshMs` for those
  // (streets, items, policies and periods still update at once).
  let soft = false, lastRefresh = -Infinity;
  const clock = () => now();
  const refresh = (): void => {
    if (!dirty) return;
    const time = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (soft && time - lastRefresh < softRefreshMs) return;
    const next = controller.update(engine.state);
    if (next !== traffic) {
      traffic = next;
      // Task 019: festivals fill the streets (still capped at maximumVisibleAgents).
      // Task 037: one persistent simulation — movers keep going and take trips from the new traffic.
      if (agents) agents.setTraffic(engine.state, next);
      else agents = createAgentSimulation(engine.state, next, { budgetMultiplier: visitorsMultiplier(engine.state, engine.config), clock });
      changed();
    }
    dirty = false; soft = false; lastRefresh = time;
  };
  const tick = (): void => {
    const elapsed = Math.max(0, now() - last);
    last = now();
    if (elapsed > 0) {
      const growth = growthTick(engine.state, engine.map, elapsed, engine.config);
      if (growth.created.length || growth.densified.length || growth.emptied.length || growth.reoccupied.length) {
        engine.bus.emit('buildingsChanged', { buildings: engine.state.buildings });
      }
    }
    const previous = traffic;
    refresh();
    const frozen = typeof reducedMotion === 'function' ? reducedMotion() : reducedMotion;
    if (!frozen && previous === traffic) agents?.update(elapsed);
    snapshots = agents?.snapshot() ?? [];
    view.setAgents(snapshots);
  };
  const mark = () => { dirty = true; soft = false; };
  const markSoft = () => { if (!dirty) soft = true; dirty = true; };
  const off = [engine.bus.on('timeTick', tick), engine.bus.on('periodChanged', () => { mark(); tick(); }),
    engine.bus.on('roadDrawn', mark), engine.bus.on('roadRemoved', mark), engine.bus.on('buildingRemoved', mark), engine.bus.on('buildingsChanged', markSoft), engine.bus.on('zonePainted', mark),
    engine.bus.on('constructionCompleted', mark), engine.bus.on('constructionRemoved', mark),
    engine.bus.on('policyActivated', mark), engine.bus.on('policyDeactivated', mark),
    engine.bus.on('gameLoaded', () => {
      controller = createTrafficSimulation(engine.map); traffic = null; agents = null;
      resetGrowth(engine.state); last = now(); mark(); tick();
    })];
  tick();
  return {
    tick,
    invalidate: mark,
    get traffic(): TrafficGrid { refresh(); return traffic!; },
    get recalculations() { return controller.recalculations; },
    get agents(): readonly AgentSnapshot[] { return snapshots; },
    dispose(): void { off.forEach(unsubscribe => unsubscribe()); view.setAgents([]); },
  };
}
export type City = ReturnType<typeof createCity>;
