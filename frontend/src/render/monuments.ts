import type { MapData, PlacedItem } from "../core/contracts";
import type { Part } from "./instances";
import { rotatedBuilder } from "./buildings";
import { worldX, worldZ } from "./terrain";

/**
 * Task 016: models of the big catalog items (parks with paths, trees and benches; school, market,
 * civic centre and stage at realistic sizes) and of the monuments (Gemini G1). Each model is built
 * around the centre of its footprint, in grid units (1 = one cell).
 */

const SIZES: Record<string, { width: number; height: number }> = {
  small_park: { width: 2, height: 2 },
  park: { width: 3, height: 3 },
  big_park: { width: 4, height: 4 },
  school: { width: 3, height: 2 },
  market: { width: 2, height: 2 },
  civic_center: { width: 2, height: 2 },
  event_stage: { width: 3, height: 3 },
  centre_medic: { width: 2, height: 2 },
  sala_esdeveniments: { width: 2, height: 2 },
  pont_vell: { width: 1, height: 1 },
  paeria: { width: 2, height: 2 },
  mercat_del_pla: { width: 2, height: 2 },
  auditori: { width: 3, height: 2 },
};

export const BIG_ITEM_IDS: ReadonlySet<string> = new Set(Object.keys(SIZES));
/** Cells covered by a placed item (big items span several cells from their top-left cell). */
export function itemFootprint(itemId: string): { width: number; height: number } {
  return SIZES[itemId] ?? { width: 1, height: 1 };
}

type Add = ReturnType<typeof rotatedBuilder>;

function tree(add: Add, dx: number, dz: number, scale = 1): void {
  add("cylinder", 0x796341, dx, 0.3 * scale, dz, 0.12 * scale, 0.6 * scale, 0.12 * scale);
  add("cone", 0x4c834f, dx, 0.9 * scale, dz, 0.72 * scale, 1.2 * scale, 0.72 * scale);
  add("cone", 0x669052, dx, 1.27 * scale, dz, 0.52 * scale, 0.7 * scale, 0.52 * scale);
}
function roundTree(add: Add, dx: number, dz: number): void {
  add("cylinder", 0x7a6140, dx, 0.32, dz, 0.12, 0.64, 0.12);
  add("sphere", 0x5d8f4f, dx, 0.95, dz, 0.8, 0.7, 0.8);
}
function bench(add: Add, dx: number, dz: number, ry = 0): void {
  add("box", 0xa77b4a, dx, 0.25, dz, 0.7, 0.08, 0.26, ry);
  add("box", 0xb18553, dx, 0.42, dz - 0.1 * Math.cos(ry), 0.7, 0.24, 0.05, ry);
}

/** Lawn, a cross of gravel paths, trees around and benches along the paths; bigger parks add a fountain and a playground. */
function parkParts(add: Add, size: number): void {
  const half = size / 2;
  add("box", 0x7eab64, 0, 0.02, 0, size - 0.05, 0.04, size - 0.05);
  add("box", 0xd8c9a3, 0, 0.045, 0, size - 0.05, 0.02, 0.36);
  add("box", 0xd8c9a3, 0, 0.046, 0, 0.36, 0.02, size - 0.05);
  const corner = half - 0.55;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    tree(add, x * corner, z * corner, size > 2 ? 1 : 0.85);
    if (size >= 3) roundTree(add, x * (corner - 0.7), z * corner);
    if (size >= 4) tree(add, x * corner, z * (corner - 0.9), 0.9);
  }
  bench(add, -0.6, 0.38, 0);
  bench(add, 0.6, -0.38, Math.PI);
  if (size >= 3) {
    add("cylinder", 0xc2b798, 0, 0.12, 0, 0.9, 0.24, 0.9);
    add("cylinder", 0x6baac1, 0, 0.25, 0, 0.74, 0.03, 0.74, 0, "water");
    bench(add, 0.38, 0.75, Math.PI / 2);
  }
  if (size >= 4) {
    // Playground corner.
    add("box", 0xe0c48a, corner - 0.3, 0.05, -corner + 0.9, 1, 0.03, 0.9);
    add("box", 0xd7b35f, corner - 0.6, 0.45, -corner + 0.9, 0.06, 0.9, 0.08);
    add("box", 0xd7b35f, corner, 0.45, -corner + 0.9, 0.06, 0.9, 0.08);
    add("box", 0xbd6550, corner - 0.3, 0.9, -corner + 0.9, 0.7, 0.06, 0.08);
    bench(add, -corner + 0.4, -0.38, Math.PI);
  }
}

function schoolParts(add: Add): void {
  add("box", 0xb9b19a, 0, 0.02, 0, 2.95, 0.04, 1.95); // schoolyard
  add("box", 0xe8dac0, -0.5, 0.75, -0.35, 1.9, 1.5, 1.1);
  add("roof", 0xbc7053, -0.5, 1.68, -0.35, 2.05, 0.36, 1.25);
  for (const dx of [-1.15, -0.75, -0.35, 0.05]) add("box", 0x647f84, dx, 0.95, 0.22, 0.24, 0.32, 0.02, 0, "window");
  add("box", 0x6f8f86, -0.5, 0.33, 0.22, 0.34, 0.64, 0.03);
  add("box", 0xd98c5f, 1.05, 0.05, 0.25, 0.8, 0.03, 1.2); // sports court
  for (const dz of [-0.25, 0.75]) add("cylinder", 0x5b6466, 1.05, 0.45, dz, 0.04, 0.9, 0.04);
  add("box", 0xe3b85d, 0.4, 1.4, -0.85, 0.035, 2.2, 0.035);
  add("box", 0xc86c55, 0.55, 2.35, -0.85, 0.3, 0.18, 0.025);
}

function marketParts(add: Add, big = false): void {
  add("box", 0xc9b79a, 0, 0.02, 0, 1.95, 0.04, 1.95);
  add("box", 0x9b7b57, 0, 0.45, 0, 1.6, 0.9, 1.4);
  add("roof", big ? 0x8c6d4d : 0xd19e5e, 0, 1.15, 0, 1.85, 0.55, 1.6);
  for (const dx of [-0.6, -0.2, 0.2, 0.6]) add("box", 0xe9d4a4, dx, 0.42, 0.71, 0.28, 0.5, 0.02, 0, "window");
  if (big) {
    add("box", 0xe6d8bd, 0, 1.6, 0, 0.6, 0.35, 0.6);
    add("roof", 0x8c6d4d, 0, 1.9, 0, 0.7, 0.25, 0.7);
  }
  for (const dx of [-0.7, 0.7]) {
    add("box", 0xc87655, dx, 0.5, 0.9, 0.36, 0.04, 0.3, 0, "stone", 0.25);
    add("box", 0xe2c49a, dx, 0.25, 0.9, 0.34, 0.3, 0.2);
  }
}

function civicCentreParts(add: Add): void {
  add("box", 0xc9c0ad, 0, 0.02, 0, 1.95, 0.04, 1.95);
  add("box", 0xe5dccb, -0.2, 0.6, -0.2, 1.4, 1.2, 1.3);
  add("box", 0x68878f, -0.2, 1.24, -0.2, 1.5, 0.08, 1.4);
  for (const dx of [-0.7, -0.2, 0.3]) add("box", 0x7a9aa3, dx, 0.7, 0.46, 0.34, 0.6, 0.02, 0, "window");
  add("box", 0xd2c5ab, 0.55, 0.2, 0.55, 0.7, 0.4, 0.7);
  roundTree(add, 0.65, -0.65);
  bench(add, 0.1, 0.8);
}

/** Primary care centre: white two-storey block, green cross, entrance canopy and an ambulance bay. */
function medicalCentreParts(add: Add): void {
  add("box", 0xc9c3b4, 0, 0.02, 0, 1.95, 0.04, 1.95);
  add("box", 0xf1efe9, -0.15, 0.55, -0.2, 1.5, 1.1, 1.3);
  add("box", 0x9fb6bd, -0.15, 1.14, -0.2, 1.58, 0.06, 1.38);
  for (const y of [0.35, 0.8]) for (const dx of [-0.7, -0.35, 0, 0.35]) add("box", 0x7a9aa3, dx, y, 0.46, 0.22, 0.24, 0.02, 0, "window");
  // Green cross on the front, lit at night.
  add("box", 0x2f9e5b, 0.45, 0.92, 0.47, 0.2, 0.06, 0.02, 0, "window");
  add("box", 0x2f9e5b, 0.45, 0.92, 0.47, 0.06, 0.2, 0.02, 0, "window");
  add("box", 0xd6dde0, 0.2, 0.42, 0.7, 0.7, 0.04, 0.4);
  for (const dx of [-0.1, 0.5]) add("cylinder", 0x8a969b, dx, 0.21, 0.86, 0.03, 0.42, 0.03);
  add("box", 0xf4f1e6, 0.72, 0.15, -0.55, 0.32, 0.22, 0.5);
  add("box", 0xd84b3c, 0.72, 0.2, -0.55, 0.33, 0.04, 0.51);
  roundTree(add, -0.75, 0.75);
}

/** Indoor event hall: dark box with a lit marquee and doors. */
function eventHallParts(add: Add): void {
  add("box", 0xb8ad97, 0, 0.02, 0, 1.95, 0.04, 1.95);
  add("box", 0x6a5866, 0, 0.6, -0.15, 1.7, 1.2, 1.45);
  add("roof", 0x4c3f4a, 0, 1.38, -0.15, 1.75, 0.36, 1.5);
  add("box", 0xf0c35a, 0, 0.95, 0.6, 1.1, 0.2, 0.06, 0, "window");
  for (const dx of [-0.3, 0, 0.3]) add("box", 0x2b2226, dx, 0.3, 0.58, 0.22, 0.5, 0.04);
  for (const dx of [-0.75, 0.75]) {
    add("cylinder", 0x465559, dx, 0.45, 0.82, 0.04, 0.9, 0.04);
    add("sphere", 0xffe3a0, dx, 0.92, 0.82, 0.14, 0.14, 0.14, 0, "window");
  }
}

function stageParts(add: Add): void {
  add("box", 0xb8ad97, 0, 0.02, 0, 2.95, 0.04, 2.95); // square
  add("box", 0x74645a, 0, 0.25, -0.85, 2.2, 0.5, 1.1);
  add("box", 0xb67155, 0, 1.55, -0.95, 2.3, 0.12, 1.2);
  for (const dx of [-1.05, 1.05]) add("box", 0x606b6e, dx, 0.95, -1.35, 0.08, 1.4, 0.08);
  add("box", 0x3e3a3a, 0, 0.95, -1.38, 2, 0.9, 0.04);
  for (const dx of [-0.9, 0.9]) add("box", 0x2e2e2e, dx, 0.75, -0.3, 0.3, 0.5, 0.25);
  for (const [dx, dz] of [[-1.2, 1.1], [1.2, 1.1], [-1.2, 0.3], [1.2, 0.3]]) {
    add("cylinder", 0x465559, dx, 0.9, dz, 0.05, 1.8, 0.05);
    add("sphere", 0xffe3a0, dx, 1.8, dz, 0.18, 0.18, 0.18, 0, "window");
  }
}

function pontVellParts(add: Add): void {
  add("box", 0x6baac1, 0, 0.03, 0, 0.98, 0.04, 0.98, 0, "water");
  add("box", 0xc8b58f, 0, 0.42, 0, 0.98, 0.14, 0.5);
  for (const dx of [-0.38, 0, 0.38]) add("box", 0xb5a07a, dx, 0.2, 0, 0.12, 0.36, 0.48);
  for (const dz of [-0.24, 0.24]) add("box", 0xd8c8a4, 0, 0.55, dz, 0.98, 0.12, 0.04);
}

function paeriaParts(add: Add): void {
  add("box", 0xcdbf9f, 0, 0.02, 0, 1.95, 0.04, 1.95);
  add("box", 0xd8c3a0, 0, 0.85, -0.1, 1.8, 1.7, 1.4);
  add("box", 0xb69f7c, 0, 1.75, -0.1, 1.9, 0.1, 1.5);
  // Ground-floor arcade and gothic windows.
  for (const dx of [-0.6, -0.2, 0.2, 0.6]) {
    add("box", 0x6b5a48, dx, 0.32, 0.61, 0.24, 0.5, 0.02);
    add("box", 0x6e7f86, dx, 1.15, 0.61, 0.18, 0.36, 0.02, 0, "window");
  }
  add("box", 0xd2bd99, 0.65, 2.05, -0.5, 0.45, 0.6, 0.45);
  add("roof", 0xa76f50, 0.65, 2.45, -0.5, 0.55, 0.3, 0.55);
  add("box", 0xcd3b37, -0.65, 2.0, 0.55, 0.03, 0.3, 0.2); // flag
  add("cylinder", 0x5b5b5b, -0.65, 1.95, 0.55, 0.02, 0.5, 0.02);
}

function auditoriParts(add: Add): void {
  add("box", 0xd4d0c8, 0, 0.02, 0, 2.95, 0.04, 1.95);
  add("box", 0xf2efe8, -0.25, 0.8, -0.15, 2.2, 1.6, 1.4);
  add("box", 0xe2ddd2, -0.25, 1.7, -0.15, 2.3, 0.25, 1.5, 0, "stone", 0.08);
  add("box", 0x7a9aa3, -0.25, 0.55, 0.56, 1.9, 0.6, 0.02, 0, "window");
  add("box", 0xbfb5a0, 1.1, 0.4, 0.3, 0.6, 0.8, 1);
  add("cylinder", 0xe9e5dc, 1.1, 0.95, 0.3, 0.45, 0.3, 0.45);
  bench(add, 0.4, 0.82);
}

/** Parts of a big item or monument, or null if the id is not one of them. */
export function bigItemParts(map: MapData, item: PlacedItem, parts: Part[]): boolean {
  const size = SIZES[item.itemId];
  if (!size) return false;
  const add = rotatedBuilder(parts, worldX(map, item.cell.x + (size.width - 1) / 2), worldZ(map, item.cell.y + (size.height - 1) / 2), 0);
  switch (item.itemId) {
    case "small_park": parkParts(add, 2); break;
    case "park": parkParts(add, 3); break;
    case "big_park": parkParts(add, 4); break;
    case "school": schoolParts(add); break;
    case "market": marketParts(add); break;
    case "mercat_del_pla": marketParts(add, true); break;
    case "civic_center": civicCentreParts(add); break;
    case "event_stage": stageParts(add); break;
    case "centre_medic": medicalCentreParts(add); break;
    case "sala_esdeveniments": eventHallParts(add); break;
    case "pont_vell": pontVellParts(add); break;
    case "paeria": paeriaParts(add); break;
    case "auditori": auditoriParts(add); break;
  }
  return true;
}
