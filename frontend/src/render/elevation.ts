import type { MapData, Road } from "../core/contracts";
import type { Part } from "./instances";
import { worldX, worldZ } from "./terrain";

/** Base height of a street on land and of a bridge deck over the river (world units). */
export const GROUND_BASE = 0.035;
export const DECK_BASE = 0.48;

/**
 * How a road cell sits in height. `flat` cells use one base height; `ramp` cells climb along
 * (dx, dy) — the direction towards the bridge — from `low` at the far edge to `high` at the bridge edge.
 */
export type CellElevation =
  | { kind: "flat"; base: number }
  | { kind: "ramp"; dx: number; dy: number; low: number; high: number };

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const key = (x: number, y: number) => `${x},${y}`;

/** True for road cells over water: they are drawn as a bridge deck. */
export function isDeckTile(map: MapData, x: number, y: number): boolean {
  const tile = map.tiles[y * map.width + x];
  return tile === "water" || tile === "bridge";
}

/**
 * Elevation of every road cell. Land streets that run straight into a bridge become a ramp, so the
 * deck never starts with a step: two cells of ramp when the street behind is straight and free,
 * otherwise one steeper cell. A land cell between two bridge ends stays at deck height.
 */
export function roadElevations(map: MapData, roads: readonly Road[]): Map<string, CellElevation> {
  const keys = new Set(roads.map((r) => key(r.cell.x, r.cell.y)));
  const deck = new Set(roads.filter((r) => isDeckTile(map, r.cell.x, r.cell.y)).map((r) => key(r.cell.x, r.cell.y)));
  const result = new Map<string, CellElevation>();
  for (const road of roads) {
    const k = key(road.cell.x, road.cell.y);
    result.set(k, { kind: "flat", base: deck.has(k) ? DECK_BASE : GROUND_BASE });
  }
  if (!deck.size) return result;

  const arms = (x: number, y: number) => DIRS.filter(([dx, dy]) => keys.has(key(x + dx, y + dy)));
  const straightAlong = (x: number, y: number, dx: number, dy: number) =>
    arms(x, y).every(([ax, ay]) => (ax === dx && ay === dy) || (ax === -dx && ay === -dy));
  const touchesDeck = (x: number, y: number) => DIRS.some(([dx, dy]) => deck.has(key(x + dx, y + dy)));

  for (const road of roads) {
    const { x, y } = road.cell;
    const k = key(x, y);
    if (deck.has(k)) continue;
    const towards = DIRS.filter(([dx, dy]) => deck.has(key(x + dx, y + dy)));
    if (!towards.length) continue;
    // Between two bridge ends (or a bridge corner): keep the whole cell at deck height.
    if (towards.length > 1) {
      result.set(k, { kind: "flat", base: DECK_BASE });
      continue;
    }
    const [dx, dy] = towards[0];
    // A junction right at the bridge end cannot tilt (the cross street would float): raise it flat,
    // and let the cross street ramp down instead.
    if (!straightAlong(x, y, dx, dy)) {
      result.set(k, { kind: "flat", base: DECK_BASE });
      continue;
    }
    const bx = x - dx, by = y - dy;
    const longRamp =
      keys.has(key(bx, by)) && !deck.has(key(bx, by)) && !touchesDeck(bx, by) && straightAlong(bx, by, dx, dy);
    if (longRamp) {
      const mid = (GROUND_BASE + DECK_BASE) / 2;
      result.set(k, { kind: "ramp", dx, dy, low: mid, high: DECK_BASE });
      result.set(key(bx, by), { kind: "ramp", dx, dy, low: GROUND_BASE, high: mid });
    } else {
      result.set(k, { kind: "ramp", dx, dy, low: GROUND_BASE, high: DECK_BASE });
    }
  }

  // Streets that meet a raised junction (not a bridge) climb up to it as well.
  for (const road of roads) {
    const { x, y } = road.cell;
    const k = key(x, y);
    const own = result.get(k)!;
    if (own.kind !== "flat" || own.base !== GROUND_BASE) continue;
    const raised = DIRS.filter(([dx, dy]) => {
      const n = result.get(key(x + dx, y + dy));
      return n?.kind === "flat" && n.base === DECK_BASE && !deck.has(key(x + dx, y + dy));
    });
    if (raised.length !== 1) continue;
    const [dx, dy] = raised[0];
    if (straightAlong(x, y, dx, dy)) result.set(k, { kind: "ramp", dx, dy, low: GROUND_BASE, high: DECK_BASE });
  }
  return result;
}

/** Base height under a point in grid coordinates (agents moving along streets, ramps included). */
export function elevationAt(elevations: ReadonlyMap<string, CellElevation>, gx: number, gy: number): number {
  const cx = Math.round(gx), cy = Math.round(gy);
  const cell = elevations.get(key(cx, cy));
  if (!cell) return GROUND_BASE;
  if (cell.kind === "flat") return cell.base;
  // Position along the climb, from 0 at the far edge to 1 at the bridge edge.
  const along = cell.dx ? (gx - cx) * cell.dx : (gy - cy) * cell.dy;
  const t = Math.min(1, Math.max(0, along + 0.5));
  return cell.low + (cell.high - cell.low) * t;
}

/**
 * Geometry of one ramp cell: an earth-and-stone embankment whose top is the slope (its bottom is hidden
 * under the ground), the sidewalk, the asphalt, a centre line on vehicle streets and low parapets.
 */
export function rampParts(
  map: MapData,
  road: Road,
  ramp: Extract<CellElevation, { kind: "ramp" }>,
  width: number,
  asphalt: number,
): Part[] {
  const parts: Part[] = [];
  const cx = worldX(map, road.cell.x), cz = worldZ(map, road.cell.y);
  const rise = ramp.high - ramp.low;
  const theta = Math.atan(rise);
  const length = Math.hypot(1, rise);
  const alongX = ramp.dx !== 0;
  const sign = alongX ? ramp.dx : ramp.dy;
  // Tilt: rotating about z lifts +x; rotating about x lifts −z.
  const rz = alongX ? sign * theta : 0;
  const rx = alongX ? 0 : -sign * theta;
  // Unit normal of the sloped top, in world axes.
  const nx = alongX ? -sign * Math.sin(theta) : 0;
  const nz = alongX ? 0 : -sign * Math.sin(theta);
  const ny = Math.cos(theta);
  const mid = (ramp.low + ramp.high) / 2;
  /** A slab lying on the slope: `top` is its top face's height above the slope, `across` its sideways offset. */
  const slab = (color: number, top: number, thick: number, across: number, wide: number, long = length) => {
    const lift = top - thick / 2;
    parts.push({
      shape: "box",
      color,
      x: cx + nx * lift + (alongX ? 0 : across),
      y: mid + ny * lift,
      z: cz + nz * lift + (alongX ? across : 0),
      sx: alongX ? long : wide,
      sy: thick,
      sz: alongX ? wide : long,
      rx,
      rz,
    });
  };
  // Embankment: deep enough that its lower edge stays below the ground plane along the whole ramp.
  slab(0xc8bea7, -0.04, 0.9, 0, 1.0);
  slab(0xddd8c6, 0.035, 0.08, 0, 1);
  slab(asphalt, 0.0575, 0.035, 0, width);
  if (road.type !== "vianants") slab(0xf4f1e6, 0.067, 0.01, 0, 0.025, 0.32);
  for (const side of [-0.46, 0.46]) slab(0xe4d9c4, 0.2, 0.18, side, 0.05);
  return parts;
}
