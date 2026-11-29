import * as THREE from "three";
import type { Heightmap, OsmData, Road } from "./data";

// Surface colours per road class (see build-osm.mjs).
const ROAD_COLOR = [0x55595e, 0x585c61, 0x5d6166, 0x606469, 0x63676c, 0x5d6166, 0x6a6d71, 0xc9bba2, 0x77797b, 0xb09b76, 0xd2c6af, 0xa8604f, 0x5b5048, 0xb9b2a6];
// Small vertical offsets so higher classes win where ribbons overlap.
const LIFT = [0.62, 0.6, 0.58, 0.56, 0.54, 0.57, 0.5, 0.48, 0.44, 0.4, 0.42, 0.46, 0.52, 0.53];

interface Pt { x: number; n: number; y: number }

/** Resample a flat polyline so no segment is longer than `maxSeg`, and attach heights. */
function densify(p: number[], maxSeg: number, hm: Heightmap, bridge: boolean, lift: number): Pt[] {
  const pts: { x: number; n: number }[] = [];
  for (let k = 0; k < p.length - 2; k += 2) {
    const x0 = p[k], n0 = p[k + 1], x1 = p[k + 2], n1 = p[k + 3];
    const len = Math.hypot(x1 - x0, n1 - n0);
    const steps = Math.max(1, Math.ceil(len / maxSeg));
    for (let s = 0; s < steps; s++) pts.push({ x: x0 + ((x1 - x0) * s) / steps, n: n0 + ((n1 - n0) * s) / steps });
  }
  pts.push({ x: p.at(-2)!, n: p.at(-1)! });
  if (!bridge) return pts.map((q) => ({ ...q, y: hm.at(q.x, q.n) + lift }));
  // Bridges: straight line between the two abutments, never below the ground + clearance.
  const ya = hm.at(pts[0].x, pts[0].n), yb = hm.at(pts.at(-1)!.x, pts.at(-1)!.n);
  let total = 0;
  const acc = [0];
  for (let k = 1; k < pts.length; k++) acc.push((total += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].n - pts[k - 1].n)));
  return pts.map((q, k) => {
    const t = total ? acc[k] / total : 0;
    const y = ya + (yb - ya) * t + Math.sin(Math.PI * t) * Math.min(total * 0.01, 1.5);
    return { ...q, y: Math.max(y, hm.at(q.x, q.n) + 0.8) + lift };
  });
}

/** Split a flat polyline into the runs that lie inside the terrain (with a small margin). */
export function clipToTerrain(p: number[], hm: Heightmap, margin = 5): number[][] {
  const runs: number[][] = [];
  let cur: number[] = [];
  for (let k = 0; k < p.length; k += 2) {
    const x = p[k], n = p[k + 1];
    if (x > hm.x0 + margin && x < hm.x1 - margin && n > hm.n0 + margin && n < hm.n1 - margin) cur.push(x, n);
    else { if (cur.length >= 4) runs.push(cur); cur = []; }
  }
  if (cur.length >= 4) runs.push(cur);
  return runs;
}

/** Offsets (left side) for each point: averaged normals with a miter limit. */
function sideVectors(pts: Pt[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.max(k - 1, 0)], b = pts[Math.min(k + 1, pts.length - 1)];
    let dx = b.x - a.x, dn = b.n - a.n;
    const l = Math.hypot(dx, dn) || 1;
    dx /= l; dn /= l;
    // Miter scale from the angle between the two adjacent segments.
    let scale = 1;
    if (k > 0 && k < pts.length - 1) {
      const p = pts[k - 1], c = pts[k], q = pts[k + 1];
      const ux = c.x - p.x, un = c.n - p.n, vx = q.x - c.x, vn = q.n - c.n;
      const lu = Math.hypot(ux, un) || 1, lv = Math.hypot(vx, vn) || 1;
      const cos = (ux * vx + un * vn) / (lu * lv);
      scale = Math.min(1 / Math.sqrt(Math.max((1 + cos) / 2, 0.08)), 2.5);
    }
    out.push([-dn * scale, dx * scale, Math.atan2(dn, dx)]);
  }
  return out;
}

class Builder {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  private c = new THREE.Color();
  ribbon(pts: Pt[], half: number, color: number, dy = 0) {
    this.c.setHex(color);
    const side = sideVectors(pts);
    const base = this.pos.length / 3;
    for (let k = 0; k < pts.length; k++) {
      const { x, n, y } = pts[k];
      const [sx, sn] = side[k];
      this.pos.push(x + sx * half, y + dy, -(n + sn * half), x - sx * half, y + dy, -(n - sn * half));
      this.col.push(this.c.r, this.c.g, this.c.b, this.c.r, this.c.g, this.c.b);
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const a = base + k * 2;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  /** Vertical quad strip from the polyline at height y down by `depth`, offset sideways. */
  curtain(pts: Pt[], off: number, top: number, bottom: number, color: number) {
    this.c.setHex(color);
    const side = sideVectors(pts);
    const base = this.pos.length / 3;
    for (let k = 0; k < pts.length; k++) {
      const { x, n, y } = pts[k];
      const [sx, sn] = side[k];
      this.pos.push(x + sx * off, y + top, -(n + sn * off), x + sx * off, y + bottom, -(n + sn * off));
      this.col.push(this.c.r, this.c.g, this.c.b, this.c.r, this.c.g, this.c.b);
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const a = base + k * 2;
      this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  box(x: number, y0: number, n: number, sx: number, sy: number, sn: number, rot: number, color: number) {
    const g = new THREE.BoxGeometry(sx, sy, sn);
    g.rotateY(rot);
    g.translate(x, y0 + sy / 2, -n);
    const p = g.getAttribute("position");
    const base = this.pos.length / 3;
    this.c.setHex(color);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    g.dispose();
  }
  mesh(mat: THREE.Material, flatNormals = false): THREE.Mesh {
    let g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    if (flatNormals) g = g.toNonIndexed();
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}

export interface RoadLayer {
  group: THREE.Group;
  roadMat: THREE.MeshStandardMaterial;
  /** Densified polylines with heights for named roads, used to place street names. */
  named: { road: Road; pts: Pt[] }[];
}

export function buildRoads(osm: OsmData, hm: Heightmap): RoadLayer {
  const surf = new Builder(), marks = new Builder(), structure = new Builder(), water = new Builder();
  const named: { road: Road; pts: Pt[] }[] = [];
  for (const r0 of osm.roads) {
    if (r0.t) continue;
    for (const p of clipToTerrain(r0.p, hm)) {
    const r = p.length === r0.p.length ? r0 : { ...r0, p };
    const bridge = r.b === 1;
    const pts = densify(r.p, bridge ? 4 : 6, hm, bridge, LIFT[r.c]);
    if (pts.length < 2) continue;
    surf.ribbon(pts, r.w / 2, ROAD_COLOR[r.c]);
    if (r.n >= 0 || (r.r >= 0 && r.c <= 1)) named.push({ road: r, pts });
    // Lane markings on big roads: dashed centre line and solid edge lines.
    if (r.c <= 4 && r.w >= 7) {
      let acc = 0;
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1];
        const len = Math.hypot(b.x - a.x, b.n - a.n);
        const dash = Math.floor(acc / 9) % 2 === 0;
        acc += len;
        if (dash) marks.ribbon([a, b], 0.12, 0xf2efe6, 0.03);
      }
      if (r.c <= 1 || r.w >= 10) {
        const half = r.w / 2 - 0.6;
        const side = sideVectors(pts);
        for (const s of [1, -1]) marks.ribbon(pts.map((q, k) => ({ x: q.x + side[k][0] * half * s, n: q.n + side[k][1] * half * s, y: q.y })), 0.1, 0xf2efe6, 0.03);
      }
    }
    if (r.c === 12) {
      // Rails on the ballast.
      const side = sideVectors(pts);
      for (const s of [0.72, -0.72]) marks.ribbon(pts.map((q, k) => ({ x: q.x + side[k][0] * s, n: q.n + side[k][1] * s, y: q.y })), 0.07, 0x9a9a9a, 0.12);
    }
    if (bridge) {
      // Deck sides, parapets and piers.
      const half = r.w / 2;
      const deckColor = r.c >= 7 && r.c !== 12 ? 0xb8ab95 : 0xa9a49c;
      structure.curtain(pts, half, 0, -1.6, deckColor);
      structure.curtain(pts, -half, 0, -1.6, deckColor);
      structure.curtain(pts, half, 1.1, 0, 0xd8d2c6);
      structure.curtain(pts, -half, 1.1, 0, 0xd8d2c6);
      structure.ribbon(pts, half, deckColor, -1.6);
      let acc = 0;
      for (let k = 1; k < pts.length - 1; k++) {
        acc += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].n - pts[k - 1].n);
        if (acc < 28) continue;
        acc = 0;
        const g = hm.at(pts[k].x, pts[k].n);
        const top = pts[k].y - 1.6;
        if (top - g > 2) {
          const ang = Math.atan2(pts[k + 1].n - pts[k - 1].n, pts[k + 1].x - pts[k - 1].x);
          structure.box(pts[k].x, g - 1, pts[k].n, 2.2, top - g + 1, Math.max(r.w * 0.8, 3), ang, 0xb3ada3);
        }
      }
    }
    }
  }
  for (const w of osm.waterLines) {
    if (w.t || w.c) continue;
    for (const p of clipToTerrain(w.p, hm)) {
      const pts = densify(p, 6, hm, false, 0.25);
      if (pts.length >= 2) water.ribbon(pts, Math.max(w.w, 1.2) / 2, 0x4b7ca3);
    }
  }

  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const markMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const structMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const waterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1 });
  const group = new THREE.Group();
  group.name = "roads";
  const m1 = surf.mesh(roadMat);
  m1.receiveShadow = true;
  const m2 = marks.mesh(markMat);
  m2.receiveShadow = true;
  const m3 = structure.mesh(structMat, true);
  m3.castShadow = m3.receiveShadow = true;
  const m4 = water.mesh(waterMat);
  group.add(m1, m2, m3, m4);
  return { group, roadMat, named };
}

/** City walls (bastions of the Seu Vella) and retaining walls as sloped stone walls. */
export function buildWalls(osm: OsmData, hm: Heightmap): THREE.Mesh {
  const b = new Builder();
  for (const w of osm.walls) {
    const raw = densify(w.p, 4, hm, false, 0);
    if (raw.length < 2) continue;
    const t = w.k ? 1.6 : 0.5;
    const color = w.k ? 0xc6aa7f : 0xb9ab95;
    // Fortress and retaining walls hold up the ground: the top follows the higher side (+ parapet),
    // the face goes down to the lower side. Each point keeps its own height.
    const side = sideVectors(raw);
    const parapet = w.k ? 1.4 : 0.7;
    const pts = raw.map((q, k) => {
      let hi = q.y, lo = q.y;
      for (const d of [3, 7]) for (const s of [1, -1]) {
        const g = hm.at(q.x + side[k][0] * d * s, q.n + side[k][1] * d * s);
        hi = Math.max(hi, g); lo = Math.min(lo, g);
      }
      return { ...q, y: Math.max(hi + parapet, lo + (w.k ? 4 : 1.5)), lo: lo - 1.5 };
    });
    const h = 0;
    for (const s of [t, -t]) {
      const base = b.pos.length / 3;
      const c = new THREE.Color(color);
      for (let k = 0; k < pts.length; k++) {
        const q = pts[k];
        b.pos.push(q.x + side[k][0] * s, q.y, -(q.n + side[k][1] * s), q.x + side[k][0] * s, q.lo, -(q.n + side[k][1] * s));
        b.col.push(c.r, c.g, c.b, c.r * 0.85, c.g * 0.85, c.b * 0.85);
      }
      for (let k = 0; k < pts.length - 1; k++) {
        const a = base + k * 2;
        b.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    b.ribbon(pts, t, color, h);
    if (w.k) {
      // Merlons along the top of the fortress walls.
      let acc = 0;
      for (let k = 1; k < pts.length; k++) {
        acc += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].n - pts[k - 1].n);
        if (acc < 3) continue;
        acc = 0;
        const ang = Math.atan2(pts[k].n - pts[k - 1].n, pts[k].x - pts[k - 1].x);
        b.box(pts[k].x, pts[k].y + h, pts[k].n, 1.4, 1.1, t * 2, ang, color);
      }
    }
  }
  const m = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), true);
  m.castShadow = m.receiveShadow = true;
  return m;
}
