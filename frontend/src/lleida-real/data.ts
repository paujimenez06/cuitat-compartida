// Loaders and shared types for the real-data Lleida model (see scripts/lleida-real/).
// World frame: x = easting - 302000, n = northing - 4610000 (UTM 31N). Three.js: X = x, Z = -n, Y = altitude - BASE_ALT.

export const BASE_ALT = 140;

export interface Road {
  c: number; // class code (0 motorway … 12 rail, 13 platform)
  w: number; // width in metres
  n: number; // name index or -1
  r: number; // ref index or -1
  b: number; // bridge
  t: number; // tunnel
  l: number; // layer
  p: number[]; // flat x,n
}
export interface WaterLine { w: number; n: number; t: number; c: number; p: number[] }
export interface Wall { h: number; k: number; p: number[] }
export interface Area { k: string; o: number[][]; i: number[][]; n: number }
export interface Label { t: string; r: number; k: string; x: number; n: number }
export interface SeuWay { id: number; tags: Record<string, string>; p: number[] }
export interface OsmData {
  names: string[];
  roads: Road[];
  waterLines: WaterLine[];
  walls: Wall[];
  areas: Area[];
  labels: Label[];
  seu: { outline?: number[][]; ways: SeuWay[] };
}

export class Heightmap {
  readonly width: number;
  readonly depth: number;
  constructor(
    readonly nx: number,
    readonly nz: number,
    readonly x0: number,
    readonly n1: number,
    readonly step: number,
    readonly h: Float32Array,
  ) {
    this.width = (nx - 1) * step;
    this.depth = (nz - 1) * step;
  }

  static parse(buf: ArrayBuffer): Heightmap {
    const dv = new DataView(buf);
    const nx = dv.getInt32(0, true);
    const nz = dv.getInt32(4, true);
    const x0 = dv.getFloat32(8, true);
    const n1 = dv.getFloat32(12, true);
    const step = dv.getFloat32(16, true);
    const minH = dv.getFloat32(20, true);
    const q = new Uint16Array(buf, 24, nx * nz);
    const h = new Float32Array(nx * nz);
    for (let k = 0; k < h.length; k++) h[k] = q[k] / 50 + minH - BASE_ALT;
    return new Heightmap(nx, nz, x0, n1, step, h);
  }

  get x1(): number { return this.x0 + this.width; }
  get n0(): number { return this.n1 - this.depth; }

  /** Height following the exact triangles of the terrain mesh (diagonal from top-left to bottom-right). */
  at(x: number, n: number): number {
    let fi = (x - this.x0) / this.step;
    let fj = (this.n1 - n) / this.step;
    fi = Math.min(Math.max(fi, 0), this.nx - 1.0001);
    fj = Math.min(Math.max(fj, 0), this.nz - 1.0001);
    const i = Math.floor(fi), j = Math.floor(fj);
    const a = fi - i, b = fj - j;
    const H = this.h, W = this.nx;
    const h00 = H[j * W + i], h10 = H[j * W + i + 1], h01 = H[(j + 1) * W + i], h11 = H[(j + 1) * W + i + 1];
    // Mesh triangles: (00, 01, 10) and (01, 11, 10) → split along the 10–01 anti-diagonal.
    if (a + b <= 1) return h00 + (h10 - h00) * a + (h01 - h00) * b;
    return h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }
}

export interface BuildingData {
  count: number;
  floors: Uint8Array;
  use: Uint8Array;
  year: Uint16Array;
  ringStart: Uint32Array;
  vertStart: Uint32Array;
  xy: Float32Array;
}

export function parseBuildings(buf: ArrayBuffer): BuildingData {
  const dv = new DataView(buf);
  const P = dv.getUint32(0, true), R = dv.getUint32(4, true), V = dv.getUint32(8, true);
  let o = 12;
  const floors = new Uint8Array(buf, o, P); o += P;
  const use = new Uint8Array(buf, o, P); o += P;
  const year = new Uint16Array(buf.slice(o, o + P * 2)); o += P * 2;
  o = Math.ceil(o / 4) * 4;
  const ringStart = new Uint32Array(buf, o, P + 1); o += (P + 1) * 4;
  const vertStart = new Uint32Array(buf, o, R + 1); o += (R + 1) * 4;
  const xy = new Float32Array(buf, o, V * 2);
  return { count: P, floors, use, year, ringStart, vertStart, xy };
}

export async function loadAll(base: string, progress: (msg: string) => void) {
  const get = async (f: string) => {
    const r = await fetch(base + f);
    if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
    return r;
  };
  progress("Descarregant relleu, edificis i carrers…");
  const [t, b, o] = await Promise.all([
    get("terrain.bin").then((r) => r.arrayBuffer()),
    get("buildings.bin").then((r) => r.arrayBuffer()),
    get("osm.json").then((r) => r.json() as Promise<OsmData>),
  ]);
  return { terrain: Heightmap.parse(t), buildings: parseBuildings(b), osm: o };
}

/** Even-odd point in polygon on a flat x,n array. */
export function insideFlat(x: number, n: number, ring: number[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], ni = ring[i + 1], xj = ring[j], nj = ring[j + 1];
    if ((ni > n) !== (nj > n) && x < ((xj - xi) * (n - ni)) / (nj - ni) + xi) inside = !inside;
  }
  return inside;
}
