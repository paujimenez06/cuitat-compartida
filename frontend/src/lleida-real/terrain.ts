import * as THREE from "three";
import type { BuildingData, Heightmap, OsmData } from "./data";

/** A rectangular window of the world painted into one canvas texture. */
export interface GroundWindow {
  x0: number;
  n1: number;
  w: number;
  h: number;
  px: number; // canvas size
}

const AREA_COLORS: Record<string, string> = {
  farmland: "#cbc08f", orchard: "#a5b26f", farmyard: "#c6b590", grass: "#a8bd78", park: "#8fb766", golf: "#97c272",
  forest: "#6d8e55", scrub: "#a7a274", wetland: "#89a982", rock: "#c2b6a1",
  residential: "#dcd5c7", commercial: "#ddd1c3", industrial: "#d0ccc5", railway: "#c4bcb0", construction: "#d3c4a2",
  cemetery: "#a4b292", institutional: "#e2d9c7", sport: "#b4cb8c", pitch: "#76a95f", parking: "#c3beb6",
  plaza: "#e4d9c6", water: "#4b7ca3", river: "#4b7ca3", pool: "#46acd4",
};
const ORDER = [
  ["farmland", "orchard", "farmyard", "forest", "scrub", "wetland", "rock", "grass"],
  ["residential", "commercial", "industrial", "railway", "construction", "cemetery", "institutional"],
  ["park", "golf", "sport", "parking", "plaza"],
  ["water", "river"],
  ["pitch", "pool"],
];
// Road colours painted under the 3D ribbons (visible from far away).
export const ROAD_PAINT = ["#6d7176", "#6d7176", "#74787d", "#787b80", "#7c7f83", "#74787d", "#85878a", "#cdbfa7", "#8e8f90", "#b7a37f", "#d3c7b1", "#b8705f", "#6a5f55", "#bdb6aa"];

function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Paint land use, sidewalks, water and roads into a canvas covering `win`. Returns colour + roughness canvases. */
export function paintGround(win: GroundWindow, osm: OsmData, bld: BuildingData): { color: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const c = document.createElement("canvas");
  c.width = c.height = win.px;
  const g = c.getContext("2d")!;
  const sx = win.px / win.w, sy = win.px / win.h;
  const tx = (x: number) => (x - win.x0) * sx;
  const ty = (n: number) => (win.n1 - n) * sy;
  const mpp = 1 / sx; // metres per pixel

  // Base: dry fields of the Segrià plain with a patchwork of plots.
  g.fillStyle = "#c4b98b";
  g.fillRect(0, 0, win.px, win.px);
  const plot = 90 / mpp;
  for (let i = 0; i < (win.px / plot) ** 2 * 1.4; i++) {
    const r = hash(i);
    g.fillStyle = r < 0.33 ? "#bdb582" : r < 0.6 ? "#cbbf92" : r < 0.8 ? "#b2b37a" : "#c9b98a";
    const x = hash(i * 3.1) * win.px, y = hash(i * 7.7) * win.px;
    g.save();
    g.translate(x, y);
    g.rotate(0.62 + (hash(i * 1.3) < 0.5 ? 0 : Math.PI / 2));
    g.fillRect(0, 0, plot * (0.6 + hash(i * 5.3)), plot * (0.4 + hash(i * 9.1) * 0.8));
    g.restore();
  }

  const ringPath = (p: number[]) => {
    g.moveTo(tx(p[0]), ty(p[1]));
    for (let k = 2; k < p.length; k += 2) g.lineTo(tx(p[k]), ty(p[k + 1]));
    g.closePath();
  };
  const linePath = (p: number[]) => {
    g.beginPath();
    g.moveTo(tx(p[0]), ty(p[1]));
    for (let k = 2; k < p.length; k += 2) g.lineTo(tx(p[k]), ty(p[k + 1]));
  };
  let orchardRows: CanvasPattern | null = null;
  const tile = Math.round(5.5 / mpp);
  if (tile >= 3) {
    const t = document.createElement("canvas");
    t.width = t.height = tile;
    const tg = t.getContext("2d")!;
    tg.fillStyle = "rgba(68,98,44,0.42)";
    tg.beginPath();
    tg.arc(tile / 2, tile / 2, tile * 0.32, 0, Math.PI * 2);
    tg.fill();
    orchardRows = g.createPattern(t, "repeat");
  }
  const fillAreas = (classes: string[]) => {
    for (const a of osm.areas) {
      if (!classes.includes(a.k)) continue;
      g.beginPath();
      for (const r of a.o) ringPath(r);
      for (const r of a.i) ringPath(r);
      g.fillStyle = AREA_COLORS[a.k];
      g.fill("evenodd");
      if (a.k === "orchard" && orchardRows) {
        // Rows of fruit trees as a repeating pattern (one fill per orchard).
        g.fillStyle = orchardRows;
        g.fill("evenodd");
      }
    }
  };

  fillAreas(ORDER[0]);
  fillAreas(ORDER[1]);

  // Urban ground: pavement around buildings and sidewalks along urban streets.
  g.lineJoin = "round";
  g.lineCap = "round";
  g.fillStyle = g.strokeStyle = "#d6cfc1";
  g.lineWidth = 7 / mpp;
  for (let p = 0; p < bld.count; p++) {
    if (bld.use[p] === 2) continue; // farm buildings stay in the fields
    const r0 = bld.ringStart[p];
    const s = bld.vertStart[r0], e = bld.vertStart[r0 + 1];
    g.beginPath();
    g.moveTo(tx(bld.xy[s * 2]), ty(bld.xy[s * 2 + 1]));
    for (let v = s + 1; v < e; v++) g.lineTo(tx(bld.xy[v * 2]), ty(bld.xy[v * 2 + 1]));
    g.closePath();
    g.fill();
    g.stroke();
  }
  for (const r of osm.roads) {
    if (r.t || r.c < 2 || r.c > 7) continue;
    g.lineWidth = (r.w + 7) / mpp;
    linePath(r.p);
    g.stroke();
  }

  fillAreas(ORDER[2]);

  // Rivers and canals.
  g.strokeStyle = AREA_COLORS.water;
  for (const w of osm.waterLines) {
    if (w.t) continue;
    g.lineWidth = Math.max((w.c ? 18 : w.w) / mpp, 1);
    linePath(w.p);
    g.stroke();
  }
  fillAreas(ORDER[3]);
  fillAreas(ORDER[4]);

  // Roads (under the 3D ribbons) so the far view keeps the street grid.
  const sorted = osm.roads.filter((r) => !r.t).sort((a, b) => b.c - a.c);
  for (const r of sorted) {
    g.strokeStyle = ROAD_PAINT[r.c];
    g.lineWidth = Math.max(r.w / mpp, r.c <= 4 ? 1.2 : 0.6);
    linePath(r.p);
    g.stroke();
  }

  // Roughness: water is glossy.
  const rough = document.createElement("canvas");
  rough.width = rough.height = Math.min(2048, win.px);
  const rg = rough.getContext("2d")!;
  const k = rough.width / win.px;
  rg.fillStyle = "#f0f0f0";
  rg.fillRect(0, 0, rough.width, rough.height);
  rg.scale(k, k);
  rg.fillStyle = rg.strokeStyle = "#262626";
  for (const a of osm.areas) {
    if (a.k !== "water" && a.k !== "river" && a.k !== "pool") continue;
    rg.beginPath();
    for (const r of a.o) {
      rg.moveTo(tx(r[0]), ty(r[1]));
      for (let q = 2; q < r.length; q += 2) rg.lineTo(tx(r[q]), ty(r[q + 1]));
      rg.closePath();
    }
    rg.fill("evenodd");
  }
  for (const w of osm.waterLines) {
    if (w.t) continue;
    rg.lineWidth = Math.max((w.c ? 18 : w.w) / mpp, 1);
    rg.beginPath();
    rg.moveTo(tx(w.p[0]), ty(w.p[1]));
    for (let q = 2; q < w.p.length; q += 2) rg.lineTo(tx(w.p[q]), ty(w.p[q + 1]));
    rg.stroke();
  }
  return { color: c, rough };
}

export const CHUNK = 128; // cells per terrain chunk side

/** Build terrain chunk meshes. Chunks fully inside `detail` use the detail texture. */
export function buildTerrain(hm: Heightmap, globalMat: THREE.Material, detailMat: THREE.Material, globalWin: GroundWindow, detailWin: GroundWindow): THREE.Group {
  const group = new THREE.Group();
  group.name = "terrain";
  const { nx, nz, step, x0, n1, h } = hm;
  for (let cj = 0; cj < nz - 1; cj += CHUNK) {
    for (let ci = 0; ci < nx - 1; ci += CHUNK) {
      const i1 = Math.min(ci + CHUNK, nx - 1), j1 = Math.min(cj + CHUNK, nz - 1);
      const cw = i1 - ci + 1, cd = j1 - cj + 1;
      const pos = new Float32Array(cw * cd * 3), nor = new Float32Array(cw * cd * 3), uv = new Float32Array(cw * cd * 2);
      const cx0 = x0 + ci * step, cx1 = x0 + i1 * step, cn1 = n1 - cj * step, cn0 = n1 - j1 * step;
      const inDetail = cx0 >= detailWin.x0 && cx1 <= detailWin.x0 + detailWin.w && cn1 <= detailWin.n1 && cn0 >= detailWin.n1 - detailWin.h;
      const win = inDetail ? detailWin : globalWin;
      let k = 0;
      for (let j = cj; j <= j1; j++) {
        for (let i = ci; i <= i1; i++, k++) {
          const x = x0 + i * step, n = n1 - j * step;
          pos[k * 3] = x;
          pos[k * 3 + 1] = h[j * nx + i];
          pos[k * 3 + 2] = -n;
          const hl = h[j * nx + Math.max(i - 1, 0)], hr = h[j * nx + Math.min(i + 1, nx - 1)];
          const hu = h[Math.max(j - 1, 0) * nx + i], hd = h[Math.min(j + 1, nz - 1) * nx + i];
          // dY/dX and dY/dZ (Z grows to the south, i.e. with j).
          const nxv = -(hr - hl) / (2 * step), nzv = -(hd - hu) / (2 * step);
          const len = Math.hypot(nxv, 1, nzv);
          nor[k * 3] = nxv / len;
          nor[k * 3 + 1] = 1 / len;
          nor[k * 3 + 2] = nzv / len;
          uv[k * 2] = (x - win.x0) / win.w;
          uv[k * 2 + 1] = 1 - (win.n1 - n) / win.h;
        }
      }
      const idx: number[] = [];
      for (let j = 0; j < cd - 1; j++) {
        for (let i = 0; i < cw - 1; i++) {
          const a = j * cw + i, b = a + 1, c = a + cw, d = c + 1;
          idx.push(a, c, b, c, d, b);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setIndex(cw * cd > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, inDetail ? detailMat : globalMat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  // Cut edges like a physical scale model: soil walls down to a base, plus a dark plinth.
  const bottom = -60;
  const wallPos: number[] = [];
  const edge = (pts: [number, number][]) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [xa, na] = pts[k], [xb, nb] = pts[k + 1];
      const ya = hm.at(xa, na), yb = hm.at(xb, nb);
      wallPos.push(xa, ya, -na, xa, bottom, -na, xb, yb, -nb, xb, yb, -nb, xa, bottom, -na, xb, bottom, -nb);
    }
  };
  const side = (fx: (t: number) => [number, number], count: number) => edge(Array.from({ length: count + 1 }, (_, t) => fx(t)));
  side((t) => [x0 + t * step, n1], nx - 1); // north
  side((t) => [hm.x1, n1 - t * step], nz - 1); // east
  side((t) => [hm.x1 - t * step, hm.n0], nx - 1); // south
  side((t) => [x0, hm.n0 + t * step], nz - 1); // west
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
  wg.computeVertexNormals();
  const soil = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x8a6f52, roughness: 1, side: THREE.DoubleSide }));
  group.add(soil);
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(hm.width + 80, 20, hm.depth + 80),
    new THREE.MeshStandardMaterial({ color: 0x2d2a27, roughness: 0.6 }),
  );
  plinth.position.set((x0 + hm.x1) / 2, bottom - 10, -(hm.n0 + n1) / 2);
  plinth.receiveShadow = true;
  group.add(plinth);
  return group;
}
