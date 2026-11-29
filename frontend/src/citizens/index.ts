// Task 037: the visible sample of people and vehicles moving like real traffic.
// Vehicles drive on the right in their lane, take curves at corners, accelerate and brake, keep their distance,
// stop at red lights and slow down at junctions; pedestrians walk on the sidewalk and cross with the lights.
// Each mover goes from an origin to a destination, disappears for a moment and starts another trip.
// The statistics stay in `sim`; this is only a sample (≤ 150), cheap enough for phones (fixed 0.1 s steps,
// a spatial hash for the vehicle ahead).
import { balance } from '../config';
import { COLECTIVOS, type AgentKind, type AgentSnapshot, type BusLine, type Cell, type ColectivoId, type Franja, type GameState, type Road } from '../core/contracts';
import { ROAD_INFO, lightColour, type Axis } from '../sim/roads';

// Structural adapter until the integrator moves the shared traffic result into core/contracts.ts.
export interface AgentTrafficInput {
  period: Franja;
  trips: Array<{ mode: AgentKind; route: Cell[]; people: number; groupId: ColectivoId | null }>;
  busLines: BusLine[];
}
export interface AgentSimulation {
  update(dtGameSeconds: number): void;
  snapshot(): AgentSnapshot[];
  /** Task 037: new traffic (or new streets/lights): movers keep their trip if it is still valid and take new ones from the new pool. */
  setTraffic(state: GameState, traffic: AgentTrafficInput): void;
}
export interface AgentOptions {
  maximumVisibleAgents?: number;
  budgetMultiplier?: number;
  /** Game seconds since the start of the game (for the traffic light cycle). Default: the simulation's own time. */
  clock?: () => number;
}

interface Piece { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; curved: boolean; start: number; length: number; cell: number;
  /** U-turn at a dead end: half circle around (cx, cy) starting towards (x0, y0) = forward direction. */
  uturn?: boolean }
interface Path { pieces: Piece[]; length: number; cells: Cell[]; loop: boolean; stops: number[]; entries: number[] }
interface Mover {
  id: string; kind: AgentKind; groupId: ColectivoId | null; path: Path | null; slot: number;
  s: number; v: number; wait: number; stopIndex: number;
  x: number; y: number; heading: number; active: boolean;
}

export const MAX_SPEED: Readonly<Record<AgentKind, number>> = { pedestrian: 0.8, bike: 1.8, car: 2.2, bus: 1.6 };
const ACCEL: Record<AgentKind, number> = { pedestrian: 3, bike: 3, car: 4, bus: 2.5 };
const BRAKE = 8;
/** Distance from the street centre to the lane (right-hand side) or the sidewalk. */
export const LANE: Readonly<Record<AgentKind, number>> = { pedestrian: 0.42, bike: 0.3, car: 0.18, bus: 0.2 };
/** Gap kept to the vehicle ahead (centre to centre). */
const MIN_GAP: Record<AgentKind, number> = { pedestrian: 0, bike: 0.3, car: 0.5, bus: 0.75 };
const STEP = 0.1;
const key = (cell: Cell) => `${cell.x},${cell.y}`;

/** Corner-rounded path through cell centres: straight halves and quadratic curves at turns. */
function buildPath(cells: Cell[], loop = false, stops: Cell[] = []): Path | null {
  if (cells.length < 2) return null;
  const pieces: Piece[] = [];
  let s = 0;
  const mid = (a: Cell, b: Cell) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const push = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, curved: boolean, cell: number, uturn = false) => {
    const length = uturn ? Math.PI * 0.3 : curved ? 0.8 : Math.hypot(x1 - x0, y1 - y0);
    if (length <= 1e-6) return;
    pieces.push({ x0, y0, cx, cy, x1, y1, curved, start: s, length, cell, uturn }); s += length;
  };
  const a = mid(cells[0], cells[1]);
  push(cells[0].x, cells[0].y, 0, 0, a.x, a.y, false, 0);
  for (let i = 1; i < cells.length - 1; i++) {
    const p = cells[i - 1], c = cells[i], n = cells[i + 1];
    const m0 = mid(p, c), m1 = mid(c, n);
    if (p.x === n.x && p.y === n.y) {
      // Dead end: drive to the end of the street and turn round in a half circle.
      push(m0.x, m0.y, 0, 0, c.x, c.y, false, i);
      push(c.x - p.x, c.y - p.y, c.x, c.y, 0, 0, true, i, true);
      push(c.x, c.y, 0, 0, m1.x, m1.y, false, i);
      continue;
    }
    const straight = c.x - p.x === n.x - c.x && c.y - p.y === n.y - c.y;
    push(m0.x, m0.y, c.x, c.y, m1.x, m1.y, !straight, i);
  }
  const last = cells[cells.length - 1], b = mid(cells[cells.length - 2], last);
  push(b.x, b.y, 0, 0, last.x, last.y, false, cells.length - 1);
  // Where each cell starts along the path (entering a junction = the stop line reference).
  const entries = cells.map((_, index) => pieces.find(piece => piece.cell === index)?.start ?? 0);
  const stopKeys = new Set(stops.map(key));
  const stopS = pieces.filter(piece => !piece.curved && piece.cell > 0 && stopKeys.has(key(cells[piece.cell]))).map(piece => piece.start + piece.length / 2);
  return { pieces, length: s, cells, loop, stops: stopS, entries };
}

function pieceAt(path: Path, s: number): Piece {
  const pieces = path.pieces;
  let lo = 0, hi = pieces.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >>> 1; if (pieces[m].start <= s) lo = m; else hi = m - 1; }
  return pieces[lo];
}

function lcg(seed: number): () => number {
  let x = seed >>> 0;
  return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
}

const OFFSETS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function createAgentSimulation(state: GameState, traffic: AgentTrafficInput, options: AgentOptions = {}): AgentSimulation {
  const cap = Math.max(0, Math.min(balance.render.maximumVisibleAgents, Math.floor(options.maximumVisibleAgents ?? balance.render.maximumVisibleAgents)));
  const random = lcg(state.randomSeed);
  let elapsed = 0;
  const now = () => options.clock ? options.clock() : elapsed;
  const movers: Mover[] = [];
  let pools: Record<AgentKind, Array<{ route: Cell[]; weight: number; groupId: ColectivoId | null }>> = { pedestrian: [], bike: [], car: [], bus: [] };
  let buses: BusLine[] = [];
  let roadTypes = new Map<string, Road['type']>();
  let lights = new Set<string>();
  let junctions = new Set<string>();

  const pick = (kind: AgentKind) => {
    const pool = pools[kind];
    if (!pool.length) return null;
    const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let cursor = random() * total;
    for (const entry of pool) { cursor -= entry.weight; if (cursor <= 0) return entry; }
    return pool[pool.length - 1];
  };

  /** Position and heading at the current distance, offset to the right-hand lane (or the sidewalk). */
  const place = (mover: Mover): void => {
    const path = mover.path; if (!path) return;
    const piece = pieceAt(path, Math.min(mover.s, path.length - 1e-6));
    const t = Math.max(0, Math.min(1, (mover.s - piece.start) / piece.length));
    let x: number, y: number, tx: number, ty: number;
    if (piece.uturn) {
      // Half circle of radius = lane around the dead end, from the right-hand lane to the opposite one.
      const dx = piece.x0, dy = piece.y0, rx = -dy, ry = dx, radius = LANE[mover.kind];
      const angle = Math.PI * t;
      mover.x = piece.cx + radius * (Math.cos(angle) * rx + Math.sin(angle) * dx);
      mover.y = piece.cy + radius * (Math.cos(angle) * ry + Math.sin(angle) * dy);
      mover.heading = Math.atan2(-Math.sin(angle) * ry + Math.cos(angle) * dy, -Math.sin(angle) * rx + Math.cos(angle) * dx);
      return;
    }
    if (piece.curved) {
      const u = 1 - t;
      x = u * u * piece.x0 + 2 * u * t * piece.cx + t * t * piece.x1;
      y = u * u * piece.y0 + 2 * u * t * piece.cy + t * t * piece.y1;
      tx = 2 * u * (piece.cx - piece.x0) + 2 * t * (piece.x1 - piece.cx);
      ty = 2 * u * (piece.cy - piece.y0) + 2 * t * (piece.y1 - piece.cy);
    } else {
      x = piece.x0 + (piece.x1 - piece.x0) * t; y = piece.y0 + (piece.y1 - piece.y0) * t;
      tx = piece.x1 - piece.x0; ty = piece.y1 - piece.y0;
    }
    const norm = Math.hypot(tx, ty) || 1;
    const wide = mover.kind === 'car' && roadTypes.get(key(path.cells[piece.cell])) === 'avinguda';
    const lane = LANE[mover.kind] * (wide ? 1.5 : 1);
    // Right-hand side: on a grid with y pointing south, the right normal of the direction (dx, dy) is (-dy, dx).
    mover.x = x + (-ty / norm) * lane; mover.y = y + (tx / norm) * lane;
    mover.heading = Math.atan2(ty, tx);
  };

  const startTrip = (mover: Mover, anywhere: boolean): void => {
    if (mover.kind === 'bus') {
      const line = buses[mover.slot % Math.max(1, buses.length)];
      mover.path = line ? buildPath(line.path, true, line.stops) : null;
    } else {
      const trip = pick(mover.kind);
      mover.path = trip ? buildPath(trip.route) : null;
      if (mover.kind === 'pedestrian') mover.groupId = trip?.groupId ?? COLECTIVOS[Math.floor(random() * COLECTIVOS.length)];
    }
    mover.s = mover.path && anywhere ? random() * mover.path.length * (mover.path.loop ? 1 : 0.9) : 0;
    mover.v = anywhere ? MAX_SPEED[mover.kind] * 0.6 : 0;
    mover.wait = 0; mover.stopIndex = 0; mover.active = !!mover.path;
    if (mover.path) while (mover.stopIndex < mover.path.stops.length && mover.path.stops[mover.stopIndex] < mover.s) mover.stopIndex++;
    place(mover);
    // Vehicles never appear on top of another one: try a few other spots, or wait at the door a moment.
    // Buses run their loop: they always appear (the following rule keeps their distance afterwards).
    if (mover.active && MIN_GAP[mover.kind] > 0 && mover.kind !== 'bus') {
      for (let attempt = 0; attempt < 6 && crowded(mover); attempt++) {
        if (!anywhere) { mover.active = false; mover.wait = 0.4; return; }
        mover.s = random() * mover.path!.length * 0.9; place(mover);
      }
      if (crowded(mover)) { mover.active = false; mover.wait = 0.4 + random(); }
    }
  };
  /** Another active vehicle closer than the safety gap in the same lane. */
  const crowded = (mover: Mover): boolean => movers.some(other => other !== mover && other.active && other.kind !== 'pedestrian' &&
    Math.hypot(other.x - mover.x, other.y - mover.y) < MIN_GAP[mover.kind] + 0.05 &&
    Math.abs(Math.cos(other.heading - mover.heading)) > 0.7);

  /** Speed limit from the street, corners, the junction or light ahead and the vehicle ahead. */
  const target = (mover: Mover, grid: Map<number, Mover[]>): number => {
    const path = mover.path!;
    const piece = pieceAt(path, mover.s);
    let limit = MAX_SPEED[mover.kind];
    if (mover.kind === 'car') limit = ROAD_INFO[roadTypes.get(key(path.cells[piece.cell])) ?? 'carrer'].carSpeed || MAX_SPEED.car;
    if (piece.curved && mover.kind !== 'pedestrian') limit *= 0.55;
    for (let k = piece.cell + 1; k <= Math.min(path.cells.length - 1, piece.cell + 2); k++) {
      const next = path.cells[k], nk = key(next);
      if (!junctions.has(nk)) continue;
      // Vehicles stop with their front at the stop line (centre 0.45 before the junction); walkers at the kerb.
      const distance = path.entries[k] - (mover.kind === 'pedestrian' ? 0.15 : 0.45) - mover.s;
      if (distance < -0.05) break; // already inside the junction: clear it
      const from = path.cells[k - 1];
      const axis: Axis = from.x !== next.x ? 'ew' : 'ns';
      if (lights.has(nk)) {
        const colour = lightColour(next, axis, now());
        if (colour === 'red' || (colour === 'amber' && distance > 0.35))
          limit = Math.min(limit, Math.sqrt(2 * BRAKE * Math.max(0, distance)) * 0.9);
      } else if (mover.kind !== 'pedestrian' && distance < 0.6) limit = Math.min(limit, MAX_SPEED[mover.kind] * 0.6); // yield
      break;
    }
    if (MIN_GAP[mover.kind] > 0) {
      const hx = Math.cos(mover.heading), hy = Math.sin(mover.heading);
      const cx = Math.floor(mover.x), cy = Math.floor(mover.y);
      let gap = Infinity;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const bucket = grid.get((cx + dx) * 4096 + (cy + dy));
        if (!bucket) continue;
        for (const other of bucket) {
          if (other === mover || other.kind === 'pedestrian') continue;
          const ox = other.x - mover.x, oy = other.y - mover.y;
          const ahead = ox * hx + oy * hy;
          if (ahead <= 0 || ahead > 1.6) continue;
          if (Math.abs(-ox * hy + oy * hx) > 0.16) continue; // another lane
          if (ahead < gap) gap = ahead;
        }
      }
      if (gap < Infinity) limit = Math.min(limit, Math.max(0, (gap - MIN_GAP[mover.kind]) * 3));
    }
    return limit;
  };

  const step = (dt: number): void => {
    elapsed += dt;
    const grid = new Map<number, Mover[]>();
    for (const mover of movers) {
      if (!mover.active) continue;
      const cell = Math.floor(mover.x) * 4096 + Math.floor(mover.y);
      const bucket = grid.get(cell); if (bucket) bucket.push(mover); else grid.set(cell, [mover]);
    }
    for (const mover of movers) {
      if (!mover.path) continue;
      if (mover.wait > 1e-6) {
        mover.wait -= dt;
        if (mover.wait <= 1e-6 && !mover.active) startTrip(mover, false);
        continue;
      }
      const goal = target(mover, grid);
      mover.v = mover.v < goal ? Math.min(goal, mover.v + ACCEL[mover.kind] * dt) : Math.max(goal, mover.v - BRAKE * dt);
      mover.s += mover.v * dt;
      const path = mover.path;
      if (mover.stopIndex < path.stops.length && mover.s >= path.stops[mover.stopIndex]) {
        mover.s = path.stops[mover.stopIndex]; mover.stopIndex++; mover.v = 0; mover.wait = 1; // bus dwell at the stop
      }
      if (mover.s >= path.length) {
        if (path.loop) { mover.s -= path.length; mover.stopIndex = 0; }
        else { mover.active = false; mover.wait = 0.5 + random() * 2; continue; } // arrived: inside for a moment, then a new trip
      }
      place(mover);
    }
  };

  const configure = (next: GameState, input: AgentTrafficInput): void => {
    roadTypes = new Map(next.roads.map(road => [key(road.cell), road.type]));
    const vehicles = new Set(next.roads.filter(road => road.type !== 'vianants').map(road => key(road.cell)));
    junctions = new Set(next.roads.filter(road => road.type !== 'vianants' &&
      OFFSETS.filter(([dx, dy]) => vehicles.has(`${road.cell.x + dx},${road.cell.y + dy}`)).length >= 3).map(road => key(road.cell)));
    lights = new Set(next.items.filter(item => item.itemId.startsWith('semafor')).map(item => key(item.cell)));
    buses = input.busLines.filter(line => line.path.length >= 3);
    pools = { pedestrian: [], bike: [], car: [], bus: [] };
    for (const trip of input.trips) if (trip.mode !== 'bus' && trip.people > 0 && trip.route.length >= 2)
      // How many are on the street at a time ∝ people × time travelling (a walker is on screen longer than a car).
      pools[trip.mode].push({ route: trip.route, weight: trip.people * (trip.route.length - 1) / MAX_SPEED[trip.mode], groupId: trip.groupId });
    // Same budget rule as before: sqrt of the volume (fewer at dawn), split by travelled distance.
    const volume = input.trips.reduce((sum, trip) => sum + trip.people, 0);
    const kinds = (['pedestrian', 'car', 'bike', 'bus'] as AgentKind[]).filter(kind => kind === 'bus' ? buses.length > 0 : pools[kind].length > 0);
    const budget = Math.min(cap, Math.max(kinds.length, Math.ceil(Math.sqrt(volume) * 8 * (input.period === 'matinada' ? 0.2 : 1) * (options.budgetMultiplier ?? 1))));
    const weights = kinds.map(kind => ({ kind, count: 0, weight: kind === 'bus' ? buses.reduce((sum, line) => sum + line.path.length, 0) : pools[kind].reduce((sum, entry) => sum + entry.weight, 0) }));
    for (let count = 0; count < budget && weights.length; count++) {
      const nextKind = count < weights.length ? weights[count] : weights.reduce((best, entry) => entry.weight / (entry.count + 1) > best.weight / (best.count + 1) ? entry : best);
      nextKind.count++;
    }
    // The visible sample keeps sidewalks alive: at least 30 % walkers when anyone walks (statistics are unchanged).
    const walkers = weights.find(entry => entry.kind === 'pedestrian'), drivers = weights.find(entry => entry.kind === 'car');
    if (walkers && drivers) {
      const minimum = Math.floor(budget * 0.3);
      const moved = Math.min(Math.max(0, minimum - walkers.count), Math.max(0, drivers.count - 1));
      walkers.count += moved; drivers.count -= moved;
    }
    // Keep movers whose trip is still on existing streets; add or drop movers to match the new budget.
    const kept: Mover[] = [];
    for (const entry of weights) {
      const mine = movers.filter(mover => mover.kind === entry.kind);
      for (let i = 0; i < entry.count; i++) {
        const existing = mine[i];
        const valid = existing?.path && existing.kind !== 'bus' && existing.path.cells.every(cell => roadTypes.has(key(cell)));
        const mover: Mover = existing ?? { id: '', kind: entry.kind, groupId: null, path: null, slot: i, s: 0, v: 0, wait: 0, stopIndex: 0, x: 0, y: 0, heading: 0, active: false };
        mover.id = `${entry.kind}-${i}`; mover.slot = i;
        kept.push(mover);
        if (!valid) startTrip(mover, true);
      }
    }
    movers.splice(0, movers.length, ...kept);
    // With everyone in the list, move any vehicle that ended up on top of another one.
    for (const mover of movers) if (mover.active && MIN_GAP[mover.kind] > 0 && mover.kind !== 'bus' && crowded(mover)) startTrip(mover, true);
  };

  configure(state, traffic);
  return {
    update(dtGameSeconds: number): void {
      if (!Number.isFinite(dtGameSeconds) || dtGameSeconds < 0) throw new RangeError('Invalid agent elapsed time');
      // A long jump (skip to night, a festival…): restart everyone somewhere along a trip instead of simulating it.
      if (dtGameSeconds > 30) { elapsed += dtGameSeconds; for (const mover of movers) startTrip(mover, true); return; }
      let left = dtGameSeconds;
      while (left > 1e-9) { const dt = Math.min(STEP, left); step(dt); left -= dt; }
    },
    snapshot(): AgentSnapshot[] {
      const result: AgentSnapshot[] = [];
      for (const mover of movers) if (mover.active && mover.path)
        result.push({ id: mover.id, kind: mover.kind, groupId: mover.groupId, position: { x: mover.x, y: mover.y }, heading: mover.heading });
      return result;
    },
    setTraffic(next: GameState, input: AgentTrafficInput): void { configure(next, input); },
  };
}
