import * as THREE from "three";
import type { GridPoint, MapData } from "../core/contracts";
import { BASE_ALT, insideFlat, loadAll, type Heightmap, type OsmData } from "../lleida-real/data";
import { buildTerrain, paintGround, type GroundWindow } from "../lleida-real/terrain";
import { buildRoads, buildWalls } from "../lleida-real/roads";
import { buildBuildings } from "../lleida-real/buildings";
import { buildStreetNames } from "../lleida-real/labels";
import { buildSeuVella, buildSuda, setSeuNight } from "../lleida-real/seuVella";
import { buildTrees } from "../lleida-real/trees";

/**
 * Where the logical grid lies on the real city (map-real.json, scripts/lleida-real/build-game-map.mjs).
 * Real coordinates are metres: x = easting − 302000, n = northing − 4610000. Cell (i, j) spans the grid corners
 * [i, i+1] × [j, j+1]; corner (gx, gy) is at origin + gx·cell·ex + gy·cell·ey.
 */
export interface RealPlacement {
  origin: [number, number];
  ex: [number, number];
  ey: [number, number];
  cell: number;
  /** Altitude (m) of the flat game board. */
  board: number;
  /** Vertical exaggeration of the real model, to match the toy proportions of the game. */
  vscale: number;
}
export type RealMap = MapData & { real?: RealPlacement };

/** Real ground around the grid that blends down to the board, in metres. */
const BLEND = 320;
const FIELD_COLORS = ["#bcb878", "#aab56c", "#c9b984", "#a0ae63", "#c4bf8a", "#b3ad6c", "#9fb26f"];

function hash(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/**
 * The 3D model of the real Lleida (relief, Catastro buildings, OSM streets, la Seu Vella) drawn around and under
 * the game grid. Inside the grid the ground is flattened to the board and painted as horta, so the game builds
 * on it; only the hills (Seu Vella, Gardeny) keep their real relief and buildings. Loads asynchronously.
 */
export class RealBackdrop {
  readonly root = new THREE.Group();
  private uniforms: { uNight: { value: number } } | null = null;
  private disposed = false;
  private night = 0;

  constructor(
    private readonly map: MapData,
    private readonly place: RealPlacement,
    scene: THREE.Scene,
    private readonly maxAnisotropy: number,
    private readonly onReady: (labels: Array<{ name: string; at: GridPoint }>) => void,
    base = import.meta.env.BASE_URL + "lleida-real/",
  ) {
    this.root.name = "real-lleida";
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(this.localToWorld());
    this.root.matrixWorldNeedsUpdate = true;
    scene.add(this.root);
    this.load(base).catch((error) => console.warn("[lleida real] no s'ha pogut carregar la maqueta:", error));
  }

  /** Real model (Three.js X = x, Y = altitude − BASE_ALT, Z = −n, metres) → game world (cells, board at y = 0). */
  private localToWorld(): THREE.Matrix4 {
    const { origin: [ox, on], ex: [exx, exn], ey: [eyx, eyn], cell: S, board, vscale } = this.place;
    const W = this.map.width, H = this.map.height;
    return new THREE.Matrix4().set(
      exx / S, 0, -exn / S, -(ox * exx + on * exn) / S - W / 2,
      0, vscale / S, 0, (BASE_ALT - board) * vscale / S,
      eyx / S, 0, -eyn / S, -(ox * eyx + on * eyn) / S - H / 2,
      0, 0, 0, 1,
    );
  }

  private toGrid(x: number, n: number): { gx: number; gy: number } {
    const { origin: [ox, on], ex: [exx, exn], ey: [eyx, eyn], cell: S } = this.place;
    const dx = x - ox, dn = n - on;
    return { gx: (dx * exx + dn * exn) / S, gy: (dx * eyx + dn * eyn) / S };
  }
  private fromGrid(gx: number, gy: number): { x: number; n: number } {
    const { origin: [ox, on], ex: [exx, exn], ey: [eyx, eyn], cell: S } = this.place;
    return { x: ox + (gx * exx + gy * eyx) * S, n: on + (gx * exn + gy * eyn) * S };
  }
  private tile(i: number, j: number) {
    return i >= 0 && j >= 0 && i < this.map.width && j < this.map.height ? this.map.tiles[j * this.map.width + i] : undefined;
  }
  /** True where the game owns the ground: inside the grid, except on the hills. */
  readonly covered = (x: number, n: number): boolean => {
    const { gx, gy } = this.toGrid(x, n);
    const t = this.tile(Math.floor(gx), Math.floor(gy));
    return t !== undefined && t !== "hill";
  };

  private async load(base: string): Promise<void> {
    const data = await loadAll(base, () => {});
    if (this.disposed) return;
    const yieldFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const hm = data.terrain, osm = data.osm;
    this.flatten(hm);

    const globalWin: GroundWindow = { x0: hm.x0, n1: hm.n1, w: hm.width, h: hm.depth, px: 4096 };
    const detailWin: GroundWindow = { x0: hm.x0 + 4 * 1280, n1: hm.n1 - 3 * 1280, w: 5 * 1280, h: 5 * 1280, px: 4096 };
    const mkMat = (win: GroundWindow) => {
      const { color, rough } = paintGround(win, osm, data.buildings);
      this.paintBoard(win, color, rough, osm);
      const map = new THREE.CanvasTexture(color);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = this.maxAnisotropy;
      const roughnessMap = new THREE.CanvasTexture(rough);
      return new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: 1, metalness: 0 });
    };
    const globalMat = mkMat(globalWin);
    await yieldFrame();
    const detailMat = mkMat(detailWin);
    await yieldFrame();
    if (this.disposed) return;
    const terrain = buildTerrain(hm, globalMat, detailMat, globalWin, detailWin);
    terrain.traverse((o) => { if (o instanceof THREE.Mesh) o.receiveShadow = true; });
    this.root.add(terrain);

    // Streets, walls and canals only where the game does not build.
    const clipped: OsmData = {
      ...osm,
      roads: osm.roads.flatMap((r) => this.clip(r.p).map((p) => ({ ...r, p }))),
      waterLines: osm.waterLines.flatMap((w) => (/Segre/.test(osm.names[w.n] ?? "") && w.c === 1 ? [w] : this.clip(w.p).map((p) => ({ ...w, p })))),
      walls: osm.walls.flatMap((w) => this.clip(w.p).map((p) => ({ ...w, p }))),
    };
    await yieldFrame();
    const roads = buildRoads(clipped, hm);
    this.root.add(roads.group, buildWalls(clipped, hm));
    await yieldFrame();

    const seu = buildSeuVella(hm);
    this.root.add(seu.group);
    const suda = buildSuda(osm, hm);
    if (suda) this.root.add(suda.group);
    const exclude: number[][] = [];
    if (osm.seu.outline) exclude.push(...osm.seu.outline);
    if (suda) exclude.push(suda.ring);
    await yieldFrame();
    if (this.disposed) return;
    const buildings = buildBuildings(data.buildings, hm, exclude, this.covered);
    this.uniforms = buildings.uniforms;
    this.root.add(buildings.group);
    await yieldFrame();

    const mid = this.fromGrid(this.map.width / 2, this.map.height / 2);
    this.root.add(buildTrees(osm, hm, mid, this.covered));
    this.root.add(buildStreetNames(roads.named, osm, 1 / this.place.cell));
    this.setNight(this.night);
    if (this.disposed) return;

    // Neighbourhoods around the grid, as map labels.
    const labels: Array<{ name: string; at: GridPoint }> = [];
    for (const l of osm.labels) {
      if (l.k !== "place" || l.r !== 1) continue;
      const g = this.toGrid(l.x, l.n);
      const out = Math.max(-g.gx, g.gx - this.map.width, -g.gy, g.gy - this.map.height);
      if (out > 0 && out < 90 && !this.map.districts.some((d) => d.name === l.t)) labels.push({ name: l.t, at: { x: g.gx - 0.5, y: g.gy - 0.5 } });
    }
    this.onReady(labels);
  }

  /** Flatten the relief inside the grid to the board, keep the hills, and blend the outside down to it. */
  private flatten(hm: Heightmap): void {
    const W = this.map.width, H = this.map.height;
    // Distance (in cells) from every hill cell to the nearest buildable one.
    const dist = new Float32Array(W * H).fill(Infinity);
    const queue: number[] = [];
    for (let s = 0; s < W * H; s++) if (this.map.tiles[s] !== "hill") { dist[s] = 0; queue.push(s); }
    for (let q = 0; q < queue.length; q++) {
      const s = queue[q], i = s % W, j = (s - i) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const r = b * W + a;
        if (dist[r] > dist[s] + 1) { dist[r] = dist[s] + 1; queue.push(r); }
      }
    }
    const distAt = (gx: number, gy: number) => {
      const fx = Math.min(Math.max(gx - 0.5, 0), W - 1.001), fy = Math.min(Math.max(gy - 0.5, 0), H - 1.001);
      const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
      const d = (ii: number, jj: number) => dist[Math.min(jj, H - 1) * W + Math.min(ii, W - 1)];
      return d(i, j) * (1 - a) * (1 - b) + d(i + 1, j) * a * (1 - b) + d(i, j + 1) * (1 - a) * b + d(i + 1, j + 1) * a * b;
    };
    const board = this.place.board - BASE_ALT;
    const S = this.place.cell;
    for (let j = 0; j < hm.nz; j++) for (let i = 0; i < hm.nx; i++) {
      const k = j * hm.nx + i, x = hm.x0 + i * hm.step, n = hm.n1 - j * hm.step;
      const { gx, gy } = this.toGrid(x, n);
      const real = hm.h[k];
      const outside = Math.max(-gx, gx - W, -gy, gy - H);
      if (outside > 0) {
        const d = Math.hypot(Math.max(0, -gx, gx - W), Math.max(0, -gy, gy - H)) * S;
        hm.h[k] = board + (real - board) * smooth(0, BLEND, d);
      } else {
        // Inside: board (a hair below, so the game's flat pieces never fight with it), hills rise from their edge.
        const w = smooth(0.35, 2.2, distAt(gx, gy));
        hm.h[k] = board - 0.2 + w * Math.max(0, real - board + 0.2);
      }
    }
  }

  /** Paint the game cells as horta (and the parks green) over the real ground, with a light line around the grid. */
  private paintBoard(win: GroundWindow, color: HTMLCanvasElement, rough: HTMLCanvasElement, osm: OsmData): void {
    const green = osm.areas.filter((a) => a.k === "park" || a.k === "grass" || a.k === "scrub" || a.k === "forest");
    const inGreen = (p: { x: number; n: number }) => green.some((a) => a.o.some((r) => insideFlat(p.x, p.n, r)));
    const ctx = color.getContext("2d")!, rctx = rough.getContext("2d")!;
    const px = (p: { x: number; n: number }): [number, number] => [((p.x - win.x0) / win.w) * win.px, ((win.n1 - p.n) / win.h) * win.px];
    const quad = (c: CanvasRenderingContext2D, i0: number, j0: number, i1: number, j1: number) => {
      c.beginPath();
      for (const [a, b] of [[i0, j0], [i1, j0], [i1, j1], [i0, j1]]) c.lineTo(...px(this.fromGrid(a, b)));
      c.closePath();
    };
    const W = this.map.width, H = this.map.height;
    const cellPx = (this.place.cell / win.w) * win.px;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const t = this.map.tiles[j * W + i];
      if (t === "water") continue;
      if (t === "hill") {
        // Hill slopes outside the real parks: dry grass and rock instead of the streets painted on the slope.
        if (inGreen(this.fromGrid(i + 0.5, j + 0.5))) continue;
        const slope = new THREE.Color("#b3ad7f").offsetHSL(0, 0, (hash(i, j) - 0.5) * 0.08);
        ctx.fillStyle = `#${slope.getHexString()}`;
        quad(ctx, i - 0.01, j - 0.01, i + 1.01, j + 1.01);
        ctx.fill();
        continue;
      }
      // Parcels of 3 × 2 cells share a crop; each cell varies a little.
      const crop = Math.floor(hash(Math.floor(i / 3), Math.floor(j / 2)) * FIELD_COLORS.length);
      const base = new THREE.Color(t === "park" ? "#95b866" : FIELD_COLORS[crop]);
      base.offsetHSL(0, 0, (hash(i, j) - 0.5) * 0.04);
      ctx.fillStyle = `#${base.getHexString()}`;
      quad(ctx, i - 0.01, j - 0.01, i + 1.01, j + 1.01);
      ctx.fill();
      rctx.fillStyle = "#ffffff";
      quad(rctx, i, j, i + 1, j + 1);
      rctx.fill();
      // Furrows along the parcel, when there are pixels enough to show them.
      if (t !== "park" && cellPx >= 6) {
        ctx.strokeStyle = "rgba(90,80,50,0.14)";
        ctx.lineWidth = Math.max(1, cellPx / 14);
        const along = hash(Math.floor(i / 3) + 7, Math.floor(j / 2)) < 0.5;
        for (let f = 0.15; f < 1; f += 0.25) {
          ctx.beginPath();
          ctx.moveTo(...px(along ? this.fromGrid(i, j + f) : this.fromGrid(i + f, j)));
          ctx.lineTo(...px(along ? this.fromGrid(i + 1, j + f) : this.fromGrid(i + f, j + 1)));
          ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = "rgba(255,250,235,0.75)";
    ctx.lineWidth = Math.max(1.5, cellPx * 0.12);
    quad(ctx, 0, 0, W, H);
    ctx.stroke();
  }

  /** Split a polyline into the runs that lie where the game does not build. */
  private clip(p: number[]): number[][] {
    const out: number[][] = [];
    let cur: number[] = [];
    const flush = () => { if (cur.length >= 4) out.push(cur); cur = []; };
    const visit = (x: number, n: number) => { if (this.covered(x, n)) flush(); else cur.push(x, n); };
    for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k], an = p[k + 1], bx = p[k + 2], bn = p[k + 3];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bn - an) / 8));
      for (let s = 0; s < steps; s++) visit(ax + ((bx - ax) * s) / steps, an + ((bn - an) * s) / steps);
    }
    if (p.length >= 2) visit(p[p.length - 2], p[p.length - 1]);
    flush();
    return out;
  }

  /** 0 = day, 1 = night: lit windows in the real buildings and the floodlit Seu Vella. */
  setNight(night: number): void {
    this.night = night;
    if (this.uniforms) this.uniforms.uNight.value = night;
    setSeuNight(night);
  }

  dispose(): void {
    this.disposed = true;
    this.root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of materials) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      }
    });
    this.root.removeFromParent();
  }
}
