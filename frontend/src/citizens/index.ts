import { balance } from '../config';
import { COLECTIVOS, type AgentKind, type AgentSnapshot, type BusLine, type Cell, type ColectivoId, type Franja, type GameState } from '../core/contracts';

// Structural adapter until the integrator moves the shared traffic result into core/contracts.ts.
export interface AgentTrafficInput {
  period: Franja;
  trips: Array<{ mode: AgentKind; route: Cell[]; people: number; groupId: ColectivoId | null }>;
  busLines: BusLine[];
}
export interface AgentSimulation { update(dtGameSeconds: number): void; snapshot(): AgentSnapshot[] }
interface Segment { from: Cell; to: Cell; start: number; end: number; dwell: number; travel: number; offsetFrom: Cell; offsetTo: Cell }
interface Mover { id: string; kind: AgentKind; groupId: ColectivoId | null; segments: Segment[]; duration: number; phase: number }
const SPEED: Record<AgentKind, number> = { pedestrian: 0.8, bike: 1.8, car: 2.2, bus: 1.6 };
const key = (cell: Cell) => `${cell.x},${cell.y}`;

function cycle(path: Cell[], kind: AgentKind, stops: Cell[] = []): { segments: Segment[]; duration: number } {
  const points = (kind === 'bus' ? path.slice(0, -1) : [...path, ...path.slice(1, -1).reverse()]).map(cell => ({ ...cell }));
  const stopKeys = new Set(stops.map(key));
  const offsets = points.map((point, i) => {
    if (kind !== 'pedestrian') return { x: 0, y: 0 };
    const previous = points[(i + points.length - 1) % points.length], next = points[(i + 1) % points.length];
    return { x: -0.09 * ((point.y - previous.y) + (next.y - point.y)), y: 0.09 * ((point.x - previous.x) + (next.x - point.x)) };
  });
  let duration = 0;
  const segments: Segment[] = [];
  for (let i = 0; i < points.length; i++) {
    const from = points[i], to = points[(i + 1) % points.length];
    const travel = Math.hypot(to.x - from.x, to.y - from.y) / SPEED[kind];
    if (!travel) continue;
    const dwell = kind === 'bus' && stopKeys.has(key(from)) ? 1 : 0;
    segments.push({ from, to, start: duration, end: duration + travel + dwell, dwell, travel, offsetFrom: offsets[i], offsetTo: offsets[(i + 1) % points.length] });
    duration += travel + dwell;
  }
  return { segments, duration };
}

export function createAgentSimulation(state: GameState, traffic: AgentTrafficInput,
  options: { maximumVisibleAgents?: number; budgetMultiplier?: number } = {}): AgentSimulation {
  const cap = Math.max(0, Math.min(balance.render.maximumVisibleAgents, Math.floor(options.maximumVisibleAgents ?? balance.render.maximumVisibleAgents)));
  const modes: AgentKind[] = ['pedestrian', 'car', 'bike', 'bus'];
  const candidates = modes.map(mode => ({ mode, routes: mode === 'bus'
    ? traffic.busLines.filter(line => line.path.length >= 3).map(line => ({ route: line.path, stops: line.stops, people: 1, groupId: null as ColectivoId | null }))
    : traffic.trips.filter(trip => trip.mode === mode && trip.people > 0 && trip.route.length >= 2)
      .map(trip => ({ ...trip, stops: [] as Cell[] })) })).filter(candidate => candidate.routes.length);
  const volume = traffic.trips.reduce((sum, trip) => sum + trip.people, 0);
  const budget = Math.min(cap, Math.max(candidates.length, Math.ceil(Math.sqrt(volume) * 8 * (traffic.period === 'matinada' ? 0.2 : 1) * (options.budgetMultiplier ?? 1))));
  const allocations = candidates.map(candidate => ({ ...candidate, count: 0, weight: candidate.routes.reduce((sum, route) => sum + route.people * (route.route.length - 1), 0) }));
  for (let count = 0; count < budget && allocations.length; count++) {
    const next = count < allocations.length ? allocations[count] : allocations.reduce((best, entry) => entry.weight / (entry.count + 1) > best.weight / (best.count + 1) ? entry : best);
    next.count++;
  }
  const movers: Mover[] = [];
  let seed = state.randomSeed >>> 0;
  for (const allocation of allocations) {
    const total = allocation.routes.reduce((sum, route) => sum + route.people * (route.route.length - 1), 0);
    for (let i = 0; i < allocation.count; i++) {
      let cursor = (i + 0.5) * total / allocation.count;
      const selected = allocation.routes.find(route => { cursor -= route.people * (route.route.length - 1); return cursor <= 0; }) ?? allocation.routes.at(-1)!;
      const movement = cycle(selected.route, allocation.mode, selected.stops);
      if (!movement.duration) continue;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      movers.push({ ...movement, id: `${allocation.mode}-${i}`, kind: allocation.mode, groupId: allocation.mode === 'pedestrian' ? selected.groupId ?? COLECTIVOS[seed % COLECTIVOS.length] : null,
        phase: seed / 4294967296 * movement.duration });
    }
  }
  let elapsed = 0;
  return {
    update(dtGameSeconds: number): void {
      if (!Number.isFinite(dtGameSeconds) || dtGameSeconds < 0) throw new RangeError('Invalid agent elapsed time');
      elapsed += dtGameSeconds;
    },
    snapshot(): AgentSnapshot[] {
      return movers.map(mover => {
        const phase = (mover.phase + elapsed) % mover.duration;
        let left = 0, right = mover.segments.length - 1;
        while (left < right) { const middle = (left + right) >>> 1; if (phase < mover.segments[middle].end) right = middle; else left = middle + 1; }
        const segment = mover.segments[left];
        const t = Math.max(0, Math.min(1, (phase - segment.start - segment.dwell) / segment.travel));
        return { id: mover.id, kind: mover.kind, groupId: mover.groupId,
          position: { x: segment.from.x + (segment.to.x - segment.from.x) * t + segment.offsetFrom.x * (1 - t) + segment.offsetTo.x * t,
            y: segment.from.y + (segment.to.y - segment.from.y) * t + segment.offsetFrom.y * (1 - t) + segment.offsetTo.y * t },
          heading: Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x) };
      });
    },
  };
}
