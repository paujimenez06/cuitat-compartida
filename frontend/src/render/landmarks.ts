import type { MapData } from "../core/contracts";
import type { Part } from "./instances";
import { worldX, worldZ } from "./terrain";

type AddPart = (
  shape: Part["shape"],
  color: number,
  dx: number,
  y: number,
  dz: number,
  sx: number,
  sy: number,
  sz: number,
  ry?: number,
) => void;

function makeAdder(result: Part[], x: number, z: number): AddPart {
  return (shape, color, dx, y, dz, sx, sy, sz, ry = 0): void => {
    result.push({ shape, color, x: x + dx, y, z: z + dz, sx, sy, sz, ry });
  };
}

/** Low-poly hill, nave, cloister and octagonal bell tower for la Seu Vella. */
export function seuVellaParts(x: number, z: number): Part[] {
  const result: Part[] = [];
  const add = makeAdder(result, x, z);
  add("cone", 0xb3a573, 0, 1.25, 0, 12, 2.5, 10.8);
  add("cylinder", 0xc4b78d, 0, 1.7, 0, 6.8, 1.5, 6);
  add("cylinder", 0xd1c296, 0, 2.46, 0, 6.9, 0.13, 6.1);
  add("box", 0xe4d2ae, 0, 3.15, 0, 3.5, 1.3, 1.3);
  add("box", 0xe4d2ae, 0.5, 3.15, 0, 1.2, 1.3, 2.8);
  add("roof", 0xa38c70, 0, 4.04, 0, 3.65, 0.6, 1.5);
  add("roof", 0xa38c70, 0.5, 4.04, 0, 1.4, 0.6, 3);
  add("cylinder", 0xe7d7b7, -2.1, 4.25, 0.7, 0.72, 3.5, 0.72);
  add("cone", 0xb5a084, -2.1, 6.2, 0.7, 0.85, 0.55, 0.85);
  for (const dx of [-0.85, 0.85])
    add("box", 0xd6c5a1, dx, 2.85, 1.8, 0.3, 0.6, 1.5);
  add("box", 0xd6c5a1, 0, 2.85, 2.4, 1.9, 0.6, 0.3);
  for (let i = 0; i < 4; i++)
    add("box", 0x8c785e, -1.1 + i * 0.7, 3.25, -0.66, 0.17, 0.45, 0.02);
  return result;
}

/**
 * Low-poly Templar castle of Gardeny: lower wide hill, massive pinkish-stone keep,
 * small Romanesque church with apse, broken perimeter wall and hillside pines.
 */
export function gardenyParts(x: number, z: number): Part[] {
  const result: Part[] = [];
  const add = makeAdder(result, x, z);

  // Wider, lower hill and stone plateau (top at y = 1.92)
  add("cone", 0xb7aa7c, 0, 0.9, 0, 13.6, 1.8, 11.8);
  add("cylinder", 0xc8ba92, 0, 1.35, 0, 7.6, 1.0, 6.4);
  add("cylinder", 0xd6c8a2, 0, 1.88, 0, 7.75, 0.1, 6.55);

  // Massive rectangular Templar keep (lighter pinkish-limestone, minimal slit windows)
  add("box", 0xebd7c5, -0.85, 2.75, -0.25, 2.6, 1.65, 1.75);
  add("box", 0xdfd0be, -0.85, 3.62, -0.25, 2.7, 0.12, 1.85);
  // Battlement merlons along keep parapet
  for (const dx of [-1.85, -0.85, 0.15]) {
    add("box", 0xebd7c5, dx, 3.74, 0.58, 0.42, 0.18, 0.16);
    add("box", 0xebd7c5, dx, 3.74, -1.08, 0.42, 0.18, 0.16);
  }
  // Two narrow arrow-slit windows on front facade
  add("box", 0x6b5849, -1.35, 2.85, 0.64, 0.12, 0.42, 0.03);
  add("box", 0x6b5849, -0.35, 2.85, 0.64, 0.12, 0.42, 0.03);

  // Small single-nave Romanesque church next to the keep, with semicircular apse
  add("box", 0xe4cbb8, 1.55, 2.42, 0.15, 1.6, 1.0, 1.05);
  add("roof", 0xb37f64, 1.55, 3.12, 0.15, 1.72, 0.42, 1.18);
  add("cylinder", 0xe4cbb8, 2.38, 2.34, 0.15, 0.78, 0.84, 0.78);
  add("cone", 0xb37f64, 2.38, 2.88, 0.15, 0.86, 0.28, 0.86);

  // Low perimeter wall remnants with broken gaps
  add("box", 0xd2beab, -2.6, 2.18, 1.9, 1.9, 0.5, 0.26);
  add("box", 0xd2beab, 0.9, 2.14, 2.05, 2.4, 0.42, 0.26);
  add("box", 0xd2beab, -3.1, 2.2, -0.2, 0.26, 0.54, 2.3);
  add("box", 0xd2beab, -1.6, 2.15, -2.1, 2.3, 0.44, 0.26);
  add("box", 0xd2beab, 2.2, 2.12, -1.9, 1.5, 0.38, 0.26);
  add("box", 0xd2beab, 3.15, 2.16, -0.6, 0.26, 0.46, 1.6);

  // Low pine trees on the hillside slopes
  const pines: ReadonlyArray<[number, number, number, number]> = [
    [-4.3, 0.75, 2.2, 0.7],
    [-3.7, 0.95, -2.1, 0.85],
    [3.8, 0.8, 2.1, 0.75],
    [4.4, 0.7, -1.8, 0.68],
    [-0.5, 0.82, 3.4, 0.72],
    [1.6, 0.78, -3.2, 0.8],
  ];
  for (const [px, py, pz, scale] of pines) {
    add("cylinder", 0x6f543e, px, py + 0.18 * scale, pz, 0.16 * scale, 0.36 * scale, 0.16 * scale);
    add("cone", 0x4f7848, px, py + 0.65 * scale, pz, 0.85 * scale, 0.85 * scale, 0.85 * scale);
  }

  return result;
}

/** Simple fallback tower for any other landmark id. */
function genericLandmarkParts(x: number, z: number): Part[] {
  const result: Part[] = [];
  const add = makeAdder(result, x, z);
  add("cylinder", 0xd1c296, 0, 0.35, 0, 2.4, 0.7, 2.4);
  add("box", 0xe4d2ae, 0, 1.5, 0, 1.2, 1.6, 1.2);
  add("roof", 0xa38c70, 0, 2.6, 0, 1.4, 0.6, 1.4);
  return result;
}

/** Builds low-poly landmark geometry dispatched by landmark id. */
export function landmarkParts(map: MapData): Part[] {
  const result: Part[] = [];
  for (const landmark of map.landmarks) {
    const x = worldX(map, landmark.cell.x + (landmark.size.width - 1) / 2);
    const z = worldZ(map, landmark.cell.y + (landmark.size.height - 1) / 2);
    if (landmark.id === "seu_vella") {
      result.push(...seuVellaParts(x, z));
    } else if (landmark.id === "gardeny") {
      result.push(...gardenyParts(x, z));
    } else {
      result.push(...genericLandmarkParts(x, z));
    }
  }
  return result;
}
