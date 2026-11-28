import type { Cell, Protagonist, WalkRequest, WalkSample } from '../core/contracts';
import type { Engine } from '../engine';
import { createRoadNetwork, findPath } from '../sim';

/**
 * Task 015: "marxa exploratòria" (exploratory walk with a gender perspective). A protagonist walks
 * home at night along real streets; each sampled point carries the night layers and nearby incidents.
 * The AI (or the local fallback) says where she feels safe or unsafe and what she would propose.
 */

const MAX_SAMPLES = 16;
const WANTED_LENGTH = 14;
const manhattan = (a: Cell, b: Cell) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Who walks: Laia or Marta (women at night) when available, otherwise the first protagonist. */
export function walker(engine: Engine): Protagonist | null {
  const people = engine.state.protagonists;
  return people.find(person => person.id === 'laia') ?? people.find(person => person.groupIds.includes('dones_nit')) ?? people[0] ?? null;
}

function nearestRoad(engine: Engine, cell: Cell): Cell | null {
  let best: Cell | null = null, distance = Infinity;
  for (const road of engine.state.roads) {
    const d = manhattan(road.cell, cell);
    if (d < distance) { distance = d; best = road.cell; }
  }
  return best;
}

/** Route home at night: from her night destination, or from a street ~14 cells away if that is too close. */
export function walkRoute(engine: Engine, person: Protagonist): Cell[] {
  const home = nearestRoad(engine, person.home);
  if (!home) return [];
  const network = createRoadNetwork(engine.state.roads);
  const destination = person.routine.find(entry => entry.period === 'nit')?.cell;
  const candidates: Cell[] = [];
  const start = destination ? nearestRoad(engine, destination) : null;
  if (start && manhattan(start, home) >= WANTED_LENGTH / 2) candidates.push(start);
  // Streets around the wanted length, closest to it first.
  candidates.push(...engine.state.roads.map(road => road.cell)
    .filter(cell => road(cell))
    .sort((a, b) => Math.abs(manhattan(a, home) - WANTED_LENGTH) - Math.abs(manhattan(b, home) - WANTED_LENGTH) || a.y - b.y || a.x - b.x)
    .slice(0, 12));
  for (const from of candidates) {
    const path = findPath(network, from, home, 'pedestrian');
    if (path && path.length >= 3) return path;
  }
  return [home];
  function road(cell: Cell): boolean { return manhattan(cell, home!) >= 6; }
}

/** The request for /api/walk: up to 16 evenly spaced points with night layers, visibility and incidents. */
export function walkRequest(engine: Engine, person: Protagonist, route: readonly Cell[]): WalkRequest {
  const grid = engine.computeLayers('nit');
  const step = Math.max(1, Math.ceil(route.length / MAX_SAMPLES));
  const picked = route.filter((_, i) => i % step === 0 || i === route.length - 1);
  const samples: WalkSample[] = picked.map(cell => {
    const i = cell.y * grid.width + cell.x;
    const layers = { noise: grid.noise[i], light: grid.light[i], activity: grid.activity[i],
      cleanliness: grid.cleanliness[i], accessibility: grid.accessibility[i], traffic: grid.traffic[i] };
    // Seeing and being seen: light first, then people around.
    const visibility = Math.min(100, Math.round(0.7 * layers.light + 0.3 * Math.min(100, layers.activity * 1.5)));
    const incidents = engine.state.incidents.filter(incident => manhattan(incident.cell, cell) <= 1);
    return { cell: { ...cell }, layers, visibility, incidents: structuredClone(incidents) };
  });
  return { protagonist: structuredClone(person), period: 'nit', route: samples };
}

/** Local reading of the walk (used when the AI gives no points): darkest point, best lit point, any incident. */
export function localWalkPoints(request: WalkRequest): Array<{ cell: Cell; feeling: 'safe' | 'unsafe' | 'comfortable'; reason: string; proposalItemId: string | null }> {
  if (!request.route.length) return [];
  const sorted = [...request.route].sort((a, b) => a.visibility - b.visibility);
  const points = [];
  const dark = sorted[0];
  if (dark.visibility < 45) points.push({ cell: dark.cell, feeling: 'unsafe' as const, reason: 'Aquí hi ha poca llum i poca gent: costa veure qui ve.', proposalItemId: 'streetlight' });
  const bright = sorted.at(-1)!;
  if (bright !== dark && bright.visibility >= 45) points.push({ cell: bright.cell, feeling: 'safe' as const, reason: 'Tram ben il·luminat i amb vida: m’hi sento tranquil·la.', proposalItemId: null });
  const incident = request.route.find(sample => sample.incidents.length);
  if (incident) points.push({ cell: incident.cell, feeling: 'unsafe' as const, reason: 'Hi ha una incidència al carrer que fa el pas incòmode.', proposalItemId: 'bin' });
  const blocked = request.route.find(sample => sample.layers.accessibility < 35);
  if (blocked) points.push({ cell: blocked.cell, feeling: 'unsafe' as const, reason: 'La vorera és estreta o difícil de passar.', proposalItemId: 'ramp' });
  return points;
}
