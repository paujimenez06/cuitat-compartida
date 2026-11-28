import type { Building, Cell, DensityLevel, MapData, Road, Side, ZoneType } from "../core/contracts";
import type { Part, Shape, Surface } from "./instances";
import { worldX, worldZ } from "./terrain";

/** Nine archetypes: zone × level (task 013). */
export type ArchetypeId =
  | "house" // residential 1: low house with a pitched roof
  | "terraced" // residential 2: narrow old-town house with balconies
  | "apartments" // residential 3: block of flats with a roof terrace
  | "shop" // commercial 1: ground-floor shop with an awning
  | "shop_flats" // commercial 2: shop below, flats above
  | "commercial" // commercial 3: wide commercial building
  | "workshop" // work 1: low workshop
  | "factory" // work 2: shed with a saw-tooth roof
  | "office"; // work 3: glass office

const ARCHETYPES: Record<ZoneType, readonly [ArchetypeId, ArchetypeId, ArchetypeId]> = {
  residential: ["house", "terraced", "apartments"],
  commercial: ["shop", "shop_flats", "commercial"],
  work: ["workshop", "factory", "office"],
};

export function archetypeFor(zone: ZoneType, density: DensityLevel): ArchetypeId {
  return ARCHETYPES[zone][Math.min(3, Math.max(1, density)) - 1];
}

/** Same FNV-1a hash as the engine, so a building looks the same before and after a save. */
export function variantOf(building: Pick<Building, "uid" | "variant">): number {
  if (building.variant !== undefined) return building.variant;
  let hash = 0x811c9dc5;
  for (let i = 0; i < building.uid.length; i++) {
    hash ^= building.uid.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash & 0x7fffffff;
}

const SIDES: readonly Side[] = ["n", "e", "s", "w"];
const OFFSET: Record<Side, Cell> = { n: { x: 0, y: -1 }, e: { x: 1, y: 0 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 } };
const RANK = { avinguda: 3, carrer: 2, vianants: 1 } as const;

/** The street the façade faces: `facing` if set, else the best road next to the cell. */
export function facingOf(building: Pick<Building, "cell" | "facing">, roads: readonly Road[]): Side {
  if (building.facing) return building.facing;
  let best: Side = "s";
  let rank = 0;
  for (const side of SIDES) {
    const x = building.cell.x + OFFSET[side].x;
    const y = building.cell.y + OFFSET[side].y;
    const road = roads.find((entry) => entry.cell.x === x && entry.cell.y === y);
    if (road && RANK[road.type] > rank) {
      best = side;
      rank = RANK[road.type];
    }
  }
  return best;
}

/** Rotation (radians around Y) that turns the local front (+z) towards a side. */
export const SIDE_ANGLE: Record<Side, number> = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

export type Palette = "historic" | "modern";
const HISTORIC = new Set(["centre_historic", "la_ribera"]);
const districtCache = new WeakMap<MapData, Map<string, string>>();

/** Old town (ochre, terracotta) or new districts (whites, light greys). */
export function paletteFor(map: MapData, cell: Cell): Palette {
  let byCell = districtCache.get(map);
  if (!byCell) {
    byCell = new Map();
    for (const district of map.districts) for (const c of district.cells) byCell.set(`${c.x},${c.y}`, district.id);
    districtCache.set(map, byCell);
  }
  const id = byCell.get(`${cell.x},${cell.y}`);
  // Without districts (tests, small maps) everything counts as old town.
  return !map.districts.length || (id !== undefined && HISTORIC.has(id)) ? "historic" : "modern";
}

const FACADES: Record<Palette, readonly number[]> = {
  historic: [0xe8cfa2, 0xdcb184, 0xd29a75, 0xeedcb8, 0xc98f6a, 0xe2c08e],
  modern: [0xeef0ec, 0xdfe3e2, 0xcfd6d8, 0xf2ece0, 0xd9d2c4, 0xe6e0d4],
};
const ROOFS: Record<ZoneType, Record<Palette, readonly number[]>> = {
  residential: { historic: [0xad5e45, 0x9c4f3a, 0xb8694c], modern: [0xbd7952, 0xc18b59, 0xb76d49] },
  commercial: { historic: [0xd4c29d, 0xc6b58e, 0xe0d1b0], modern: [0xc7d4ca, 0xd9e2d7, 0xb9cbc4] },
  work: { historic: [0x6e787c, 0x7b8589, 0x657379], modern: [0x839398, 0x74878e, 0x8d9c9f] },
};

/** Roof families stay distinct across districts and all nine archetypes. */
export function roofColorFor(zone: ZoneType, palette: Palette, variant: number): number {
  const colors = ROOFS[zone][palette];
  return colors[bits(variant, 11, colors.length)];
}
const AWNINGS = [0xc66049, 0x3f7f8c, 0xd8a23a, 0x6f9a4f, 0xa25a8a, 0x4f6fa8];
const WORK = [0xa4b5c0, 0x9aa7ad, 0xb6b0a2, 0xa8a196];
const GLASS = [0x7fa6b8, 0x6f95a6, 0x8fb0ac];
const WINDOW = 0xead9a9;
const DARK = 0x4b5458;

/** Bits of the variant pick independent details. */
const bits = (variant: number, shift: number, size: number): number => (variant >>> shift) % size;

/** Visible height of each archetype (for markers above buildings). */
export function heightOf(archetype: ArchetypeId, variant = 0): number {
  switch (archetype) {
    case "house": return 1.1 + bits(variant, 2, 2) * 0.25 + 0.45;
    case "terraced": return 1.9 + bits(variant, 2, 2) * 0.5 + 0.4;
    case "apartments": return 3.1 + bits(variant, 2, 2) * 0.55 + 0.2;
    case "shop": return 1.0;
    case "shop_flats": return 2.2 + 0.4;
    case "commercial": return 2.4;
    case "workshop": return 0.95;
    case "factory": return 1.45;
    case "office": return 3.4 + bits(variant, 2, 2) * 0.6;
  }
}

type Add = (shape: Shape, color: number, dx: number, y: number, dz: number,
  sx: number, sy: number, sz: number, ry?: number, surface?: Surface, rz?: number) => void;

/** A builder centred on a cell whose local +z (front) is rotated towards `angle`. */
export function rotatedBuilder(parts: Part[], x: number, z: number, angle: number, base = 0): Add {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (shape, color, dx, y, dz, sx, sy, sz, ry = 0, surface = "stone", rz = 0) => {
    parts.push({
      shape, color, surface, sx, sy, sz, rz,
      x: x + dx * cos + dz * sin,
      y: y + base,
      z: z - dx * sin + dz * cos,
      ry: ry + angle,
    });
  };
}

/** Grey, unlit version for empty buildings. */
function faded(color: number): number {
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
  const mix = (c: number) => Math.round(c * 0.45 + 0x9a * 0.55);
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

interface Look { facade: number; roof: number; accent: number; lit: boolean; variant: number; palette: Palette }

function windowsRow(add: Add, look: Look, y: number, count: number, width: number, depth: number, h = 0.2): void {
  const surface: Surface = look.lit ? "window" : "stone";
  const color = look.lit ? WINDOW : DARK;
  for (let i = 0; i < count; i++) {
    const dx = count === 1 ? 0 : -width / 2 + (width / (count - 1)) * i;
    add("box", color, dx, y, depth / 2 + 0.008, 0.12, h, 0.018, 0, surface);
  }
}
function sideWindows(add: Add, look: Look, y: number, width: number, _depth: number): void {
  const surface: Surface = look.lit ? "window" : "stone";
  const color = look.lit ? WINDOW : DARK;
  add("box", color, width / 2 + 0.008, y, 0, 0.018, 0.2, 0.14, 0, surface);
  add("box", color, -width / 2 - 0.008, y, 0, 0.018, 0.2, 0.14, 0, surface);
}
function pitchedRoof(add: Add, look: Look, top: number, width: number, depth: number): void {
  if (bits(look.variant, 5, 2) === 0) {
    // Four slopes (hip roof).
    add("roof", look.roof, 0, top + 0.2, 0, width + 0.12, 0.42, depth + 0.12);
  } else {
    // Two slopes: ridge from front to back.
    for (const side of [-1, 1])
      add("box", look.roof, side * width * 0.26, top + 0.16, 0, width * 0.62, 0.06, depth + 0.12, 0, "stone", side * -0.55);
  }
}

function archetypeParts(add: Add, archetype: ArchetypeId, look: Look): void {
  const v = look.variant;
  const wide = bits(v, 0, 2) === 1;
  switch (archetype) {
    case "house": {
      const w = wide ? 0.84 : 0.74, d = 0.72, h = 1.1 + bits(v, 2, 2) * 0.25;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      pitchedRoof(add, look, h, w, d);
      add("box", 0x6b4f3a, 0, 0.26, d / 2 + 0.01, 0.16, 0.5, 0.02); // door
      windowsRow(add, look, h * 0.62, 2, w * 0.55, d);
      sideWindows(add, look, h * 0.62, w, d);
      if (bits(v, 6, 3) === 0) add("box", 0x8a5a45, w * 0.28, h + 0.32, -d * 0.2, 0.1, 0.3, 0.1); // chimney
      break;
    }
    case "terraced": {
      const w = 0.66, d = 0.78, floors = 3 + bits(v, 2, 2), h = 0.2 + floors * 0.5;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      pitchedRoof(add, look, h, w, d);
      add("box", 0x5a4232, 0, 0.27, d / 2 + 0.01, 0.17, 0.52, 0.02);
      for (let f = 1; f < floors; f++) {
        const y = 0.2 + f * 0.5;
        windowsRow(add, look, y + 0.08, 2, w * 0.5, d, 0.26);
        // Balcony: slab + railing.
        add("box", 0xcfc6b4, 0, y - 0.07, d / 2 + 0.07, w * 0.8, 0.03, 0.13);
        add("box", 0x3f4a4c, 0, y + 0.01, d / 2 + 0.13, w * 0.8, 0.13, 0.012);
      }
      sideWindows(add, look, h * 0.5, w, d);
      break;
    }
    case "apartments": {
      const w = 0.88, d = 0.84, floors = 5 + bits(v, 2, 2), h = 0.15 + floors * 0.55;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      add("box", look.roof, 0, h + 0.03, 0, w + 0.04, 0.06, d + 0.04); // roof slab
      for (const s of [-1, 1]) add("box", look.facade, s * (w / 2), h + 0.12, 0, 0.04, 0.14, d); // parapet
      add("box", 0x51463c, 0, 0.27, d / 2 + 0.01, 0.22, 0.52, 0.02);
      for (let f = 1; f < floors; f++) {
        windowsRow(add, look, 0.15 + f * 0.55 + 0.12, 3, w * 0.66, d);
        sideWindows(add, look, 0.15 + f * 0.55 + 0.12, w, d);
      }
      if (bits(v, 5, 2) === 0) add("cylinder", 0x8d9599, w * 0.22, h + 0.3, -d * 0.2, 0.22, 0.42, 0.22); // water tank
      else add("cylinder", 0x5b6266, -w * 0.25, h + 0.45, -d * 0.25, 0.025, 0.8, 0.025); // antenna
      break;
    }
    case "shop": {
      const w = wide ? 0.88 : 0.8, d = 0.74, h = 0.9;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      add("box", look.roof, 0, h + 0.04, 0, w + 0.04, 0.08, d + 0.04);
      add("box", look.lit ? 0x9fc7d0 : DARK, 0, 0.32, d / 2 + 0.01, w * 0.78, 0.46, 0.02, 0, look.lit ? "window" : "stone");
      add("box", look.accent, 0, 0.66, d / 2 + 0.16, w * 1.08, 0.08, 0.48, 0, "stone", 0); // awning
      add("box", look.accent, 0, 0.59, d / 2 + 0.39, w * 1.08, 0.16, 0.02);
      add("box", 0xf1dfbb, 0, 0.8, d / 2 + 0.02, w * 0.6, 0.12, 0.02); // sign
      break;
    }
    case "shop_flats": {
      const w = 0.82, d = 0.8, h = 2.2;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      add("box", look.roof, 0, h + 0.04, 0, w + 0.04, 0.08, d + 0.04);
      add("box", look.lit ? 0x9fc7d0 : DARK, 0, 0.32, d / 2 + 0.01, w * 0.8, 0.46, 0.02, 0, look.lit ? "window" : "stone");
      add("box", look.accent, 0, 0.66, d / 2 + 0.18, w * 1.08, 0.08, 0.48);
      add("box", look.accent, 0, 0.59, d / 2 + 0.41, w * 1.08, 0.16, 0.02);
      for (const y of [1.15, 1.7]) windowsRow(add, look, y, 3, w * 0.6, d);
      sideWindows(add, look, 1.4, w, d);
      break;
    }
    case "commercial": {
      const w = 0.94, d = 0.88, h = 2.3;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      add("box", look.roof, 0, h + 0.04, 0, w + 0.03, 0.08, d + 0.03);
      for (const y of [0.4, 1.15, 1.85])
        add("box", look.lit ? 0x9fc7d0 : DARK, 0, y, d / 2 + 0.01, w * 0.86, 0.42, 0.02, 0, look.lit ? "window" : "stone");
      add("box", look.accent, 0, 0.72, d / 2 + 0.18, w * 1.08, 0.08, 0.48);
      add("box", look.accent, 0, 0.65, d / 2 + 0.41, w * 1.08, 0.16, 0.02);
      add("box", look.accent, 0, h + 0.32, d * 0.3, w * 0.7, 0.42, 0.06); // big sign on the roof
      break;
    }
    case "workshop": {
      const w = wide ? 0.92 : 0.84, d = 0.78, h = 0.85;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      add("box", look.roof, 0, h + 0.04, 0, w + 0.04, 0.08, d + 0.04);
      add("box", 0x7d868a, 0, 0.32, d / 2 + 0.01, w * 0.5, 0.6, 0.02); // roller door
      for (let i = 0; i < 4; i++) add("box", 0x6a7377, 0, 0.1 + i * 0.14, d / 2 + 0.02, w * 0.5, 0.015, 0.01);
      windowsRow(add, look, 0.6, 1, 0, d);
      if (bits(v, 6, 2) === 0) add("cylinder", 0x707a7e, -w * 0.3, h + 0.35, -d * 0.2, 0.08, 0.6, 0.08);
      break;
    }
    case "factory": {
      const w = 0.94, d = 0.9, h = 1.0;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      // Saw-tooth roof: three teeth across the width.
      for (let i = 0; i < 3; i++) {
        const dx = -w / 3 + (w / 3) * i;
        add("box", look.roof, dx, h + 0.17, 0, w / 3.2, 0.05, d, 0, "stone", 0.75);
        add("box", look.lit ? 0x9fc7d0 : DARK, dx + w / 7.5, h + 0.17, 0, 0.02, 0.3, d * 0.9, 0, look.lit ? "window" : "stone");
      }
      add("box", 0x7d868a, 0, 0.36, d / 2 + 0.01, w * 0.42, 0.68, 0.02);
      break;
    }
    case "office": {
      const w = 0.86, d = 0.86, floors = 6 + bits(v, 2, 2), h = floors * 0.55 + 0.1;
      add("box", look.facade, 0, h / 2, 0, w, h, d);
      for (let f = 0; f < floors; f++) {
        const y = 0.35 + f * 0.55;
        const surface: Surface = look.lit ? "window" : "stone";
        add("box", look.lit ? look.accent : DARK, 0, y, d / 2 + 0.01, w * 0.9, 0.36, 0.02, 0, surface);
        add("box", look.lit ? look.accent : DARK, w / 2 + 0.01, y, 0, 0.02, 0.36, d * 0.9, 0, surface);
        add("box", look.lit ? look.accent : DARK, -w / 2 - 0.01, y, 0, 0.02, 0.36, d * 0.9, 0, surface);
      }
      add("box", look.roof, 0, h + 0.03, 0, w + 0.04, 0.06, d + 0.04);
      add("box", 0x5d666a, 0, h + 0.15, 0, w * 0.5, 0.3, d * 0.5); // roof plant
      break;
    }
  }
}

/** Parts of one building centred at its cell (y = 0), oriented towards its street. */
export function singleBuildingParts(map: MapData, building: Building, roads: readonly Road[]): Part[] {
  const parts: Part[] = [];
  const variant = variantOf(building);
  const palette = paletteFor(map, building.cell);
  const empty = building.residents <= 0 && building.occupancy <= 0;
  const facadeColors = building.zone === "work" ? WORK : FACADES[palette];
  let facade = facadeColors[bits(variant, 8, facadeColors.length)];
  let roof = roofColorFor(building.zone, palette, variant);
  let accent = building.zone === "work" ? GLASS[bits(variant, 13, GLASS.length)] : AWNINGS[bits(variant, 13, AWNINGS.length)];
  if (empty) { facade = faded(facade); roof = faded(roof); accent = faded(accent); }
  const look: Look = { facade, roof, accent, lit: !empty, variant, palette };
  const add = rotatedBuilder(parts, worldX(map, building.cell.x), worldZ(map, building.cell.y), SIDE_ANGLE[facingOf(building, roads)]);
  archetypeParts(add, archetypeFor(building.zone, building.density), look);
  return parts;
}

/** Scaffolding around a building that is going up a level (progress 0..1). */
export function scaffoldParts(map: MapData, building: Building, height: number): Part[] {
  const parts: Part[] = [];
  const add = rotatedBuilder(parts, worldX(map, building.cell.x), worldZ(map, building.cell.y), 0);
  const wood = 0xb08a55, s = 0.49;
  for (const [dx, dz] of [[-s, -s], [s, -s], [-s, s], [s, s]] as const)
    add("box", wood, dx, height / 2, dz, 0.035, height, 0.035);
  for (let y = 0.5; y < height; y += 0.55) {
    add("box", wood, 0, y, s, 1, 0.03, 0.06);
    add("box", wood, 0, y, -s, 1, 0.03, 0.06);
    add("box", wood, s, y, 0, 0.06, 0.03, 1);
    add("box", wood, -s, y, 0, 0.06, 0.03, 1);
  }
  return parts;
}

/**
 * All buildings. `growth` maps uid → progress (0..1) of a level-up: the building rises from
 * 25 % of its height inside scaffolding.
 */
export function buildingParts(map: MapData, buildings: readonly Building[], roads: readonly Road[] = [],
  growth: ReadonlyMap<string, number> = new Map()): Part[] {
  const parts: Part[] = [];
  for (const building of buildings) {
    const own = singleBuildingParts(map, building, roads);
    const progress = growth.get(building.uid);
    if (progress === undefined) { parts.push(...own); continue; }
    const eased = 1 - (1 - Math.min(1, progress)) ** 3;
    const scale = 0.25 + 0.75 * eased;
    for (const part of own) parts.push({ ...part, y: part.y * scale, sy: part.sy * scale });
    if (progress < 0.85) parts.push(...scaffoldParts(map, building, heightOf(archetypeFor(building.zone, building.density), variantOf(building)) + 0.2));
  }
  return parts;
}
