// Task 037: street geometry — junctions keep their sidewalk corners, markings only where they belong.
import { describe, expect, it } from 'vitest';
import type { MapData, Road } from '../core/contracts';
import { roadParts, roadShape } from './models';
import { worldX, worldZ } from './terrain';

const map: MapData = { width: 9, height: 9, tiles: Array(81).fill('grass'), initialRoads: [], initialBuildings: [], initialItems: [],
  landmarks: [], districts: [], riverPath: [] };
const road = (x: number, y: number, type: Road['type'] = 'carrer'): Road => ({ cell: { x, y }, type, bikeLane: false });
const plus = [road(4, 4), road(3, 4), road(5, 4), road(4, 3), road(4, 5), road(2, 4), road(6, 4)];
const ASPHALT = 0x626b70, WHITE = 0xf4f1e6;
const at = (x: number, y: number) => ({ x: worldX(map, x), z: worldZ(map, y) });

describe('street geometry', () => {
  it('recognises junctions, straights and corners', () => {
    const keys = new Set(plus.map(r => `${r.cell.x},${r.cell.y}`));
    expect(roadShape(keys, road(4, 4)).junction).toBe(true);
    expect(roadShape(keys, road(3, 4)).straight).toBe(true);
    const corner = new Set(['1,1', '2,1', '1,2']);
    expect(roadShape(corner, road(1, 1))).toMatchObject({ junction: false, straight: false });
  });

  it('a corner keeps its outer sidewalk: no asphalt reaches the far corner of the cell', () => {
    const roads = [road(1, 1), road(2, 1), road(1, 2)];
    const centre = at(1, 1);
    const asphalt = roadParts(map, roads).filter(part => part.color === ASPHALT && Math.abs(part.x - centre.x) < 0.6 && Math.abs(part.z - centre.z) < 0.6);
    // The north-west corner (-0.5, -0.5) of the corner cell must stay sidewalk.
    const coversCorner = asphalt.some(part => part.x - part.sx / 2 <= centre.x - 0.45 && part.z - part.sz / 2 <= centre.z - 0.45);
    expect(coversCorner).toBe(false);
  });

  it('zebra crossings next to a junction, no centre line inside it, stop lines only with a light', () => {
    const plain = roadParts(map, plus);
    const lit = roadParts(map, plus, new Set(['4,4']));
    const centre = at(4, 4);
    const markingsInJunction = plain.filter(part => part.color === WHITE && Math.abs(part.x - centre.x) < 0.3 && Math.abs(part.z - centre.z) < 0.3);
    expect(markingsInJunction).toHaveLength(0);
    const zebra = plain.filter(part => part.color === WHITE && part.sx === 0.16);
    expect(zebra.length).toBeGreaterThanOrEqual(8); // stripes on the arms
    expect(lit.filter(part => part.color === WHITE).length).toBeGreaterThan(plain.filter(part => part.color === WHITE).length);
  });
});
