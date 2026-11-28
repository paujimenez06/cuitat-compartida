import { COLECTIVOS, type Impact } from '../core/contracts';
import { computeTargets, forecastBuild, type BuildForecast, type Engine } from '../engine';

export function forecastImpacts(prediction: Pick<BuildForecast, 'byGroup' | 'byProtagonist'>): Impact[] {
  const impacts: Impact[] = [];
  for (const id of COLECTIVOS) {
    const delta = prediction.byGroup[id];
    if (Math.abs(delta) >= 0.5) impacts.push({ target: { kind: 'colectivo', id }, delta: Number(delta.toFixed(1)), memory: null });
  }
  for (const [id, delta] of Object.entries(prediction.byProtagonist)) {
    if (Math.abs(delta) >= 0.5) impacts.push({ target: { kind: 'protagonist', id }, delta: Number(delta.toFixed(1)), memory: null });
  }
  return impacts;
}
export function compareTargets(before: ReturnType<typeof computeTargets>, after: ReturnType<typeof computeTargets>): BuildForecast {
  return { valid: true,
    byGroup: Object.fromEntries(COLECTIVOS.map(id => [id, after.byGroup[id] - before.byGroup[id]])) as BuildForecast['byGroup'],
    byProtagonist: Object.fromEntries(Object.entries(after.byProtagonist).map(([id, value]) => [id, value - (before.byProtagonist[id] ?? value)])),
    buildings: Object.fromEntries(Object.entries(after.buildings).map(([uid, value]) => [uid, value - (before.buildings[uid] ?? value)])) };
}
/** Re-evaluate at commit time. Only annotate a decision actually created by this action. */
export function commitDecision<T>(engine: Engine, action: () => T,
  prediction?: Parameters<typeof forecastBuild>[2] | BuildForecast): T {
  const before = prediction ? null : computeTargets(engine.map, engine.state, engine.state.time.period, engine.config);
  const forecast = prediction && ('kind' in prediction ? forecastBuild(engine.map, engine.state, prediction, engine.config) : prediction);
  const count = engine.state.decisions.length;
  const result = action();
  if (engine.state.decisions.length > count) {
    const deltas = forecast || compareTargets(before!, computeTargets(engine.map, engine.state, engine.state.time.period, engine.config));
    engine.annotateLastDecision(forecastImpacts(deltas));
  }
  return result;
}

export function forecastBikeLane(engine: Engine, cells: readonly { x: number; y: number }[]): BuildForecast {
  const before = computeTargets(engine.map, engine.state, engine.state.time.period, engine.config);
  const copy = structuredClone(engine.state);
  const keys = new Set(cells.map(cell => `${cell.x},${cell.y}`));
  for (const road of copy.roads) if (keys.has(`${road.cell.x},${road.cell.y}`) && road.type !== 'vianants') road.bikeLane = true;
  return compareTargets(before, computeTargets(engine.map, copy, copy.time.period, engine.config));
}
