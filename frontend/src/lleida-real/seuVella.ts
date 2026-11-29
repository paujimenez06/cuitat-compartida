import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Heightmap, OsmData } from "./data";

/*
 * La Seu Vella de Lleida, modelled by hand on top of the OpenStreetMap footprint (relation 4008211).
 *
 * The complex is rotated ~44° from east. We work in a local frame:
 *   u → along the church axis (south-west → north-east, towards the apses)
 *   v → across it (south-east → north-west)
 *   origin = centre of the octagonal bell tower, at the south corner of the cloister.
 * From the footprint: cloister u 0–56 × v 0–70; nave u 56–82.5 × v 14–52; transept u 82.5–99 × v 7–65;
 * five apses beyond u = 99; Porta dels Fillols porch on the south-east side of the nave.
 * Group-local coordinates are (u, h, -v); the group is rotated by THETA around Y.
 */
const ORIGIN = { x: 264.0, n: 20.4 };
const THETA = (44 * Math.PI) / 180;

export function seuToWorld(u: number, v: number): { x: number; n: number } {
  return {
    x: ORIGIN.x + u * Math.cos(THETA) - v * Math.sin(THETA),
    n: ORIGIN.n + u * Math.sin(THETA) + v * Math.cos(THETA),
  };
}

type Geo = THREE.BufferGeometry;
const MATS = {
  stone: new THREE.MeshStandardMaterial({ color: 0xd2b78f, roughness: 0.92 }),
  trim: new THREE.MeshStandardMaterial({ color: 0xbfa27a, roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0xb9a383, roughness: 0.95 }),
  void: new THREE.MeshStandardMaterial({ color: 0x23211f, roughness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x3a4a63, roughness: 0.25, metalness: 0.3, emissive: 0x000000 }),
  garden: new THREE.MeshStandardMaterial({ color: 0x86a35f, roughness: 1 }),
};
type MatKey = keyof typeof MATS;

class Kit {
  parts: Record<MatKey, Geo[]> = { stone: [], trim: [], roof: [], void: [], glass: [], garden: [] };
  add(m: MatKey, g: Geo) {
    this.parts[m].push(g.index ? g.toNonIndexed() : g);
  }
  box(m: MatKey, u0: number, u1: number, v0: number, v1: number, h0: number, h1: number) {
    const g = new THREE.BoxGeometry(Math.abs(u1 - u0), h1 - h0, Math.abs(v1 - v0));
    g.translate((u0 + u1) / 2, (h0 + h1) / 2, -(v0 + v1) / 2);
    this.add(m, g);
  }
  /** Octagonal prism with flat faces looking along ±u and ±v. */
  octa(m: MatKey, u: number, v: number, r: number, h0: number, h1: number, rTop = r) {
    const g = new THREE.CylinderGeometry(rTop, r, h1 - h0, 8, 1);
    g.rotateY(Math.PI / 8);
    g.translate(u, (h0 + h1) / 2, -v);
    this.add(m, g);
  }
  pyramid(m: MatKey, u: number, v: number, r: number, h0: number, h1: number, sides = 8) {
    const g = new THREE.ConeGeometry(r, h1 - h0, sides, 1);
    g.rotateY(Math.PI / sides);
    g.translate(u, (h0 + h1) / 2, -v);
    this.add(m, g);
  }
  /** Flat element (built in XY, normal +Z) turned to face `angle` (0 = +Z = -v side) and moved to (u, h, v). */
  facing(m: MatKey, g: Geo, u: number, h: number, v: number, angle: number) {
    g.rotateY(angle);
    g.translate(u, h, -v);
    this.add(m, g);
  }
}

/** Pointed (equilateral) arch outline: width w, straight jambs up to hs, apex at hs + 0.866 w. */
function archOutline(p: THREE.Path, cx: number, y0: number, w: number, hs: number) {
  p.moveTo(cx - w / 2, y0);
  p.lineTo(cx + w / 2, y0);
  p.lineTo(cx + w / 2, y0 + hs);
  p.absarc(cx - w / 2, y0 + hs, w, 0, Math.PI / 3, false);
  p.absarc(cx + w / 2, y0 + hs, w, (2 * Math.PI) / 3, Math.PI, false);
  p.lineTo(cx - w / 2, y0);
}
function archShape(w: number, hs: number): THREE.Shape {
  const s = new THREE.Shape();
  archOutline(s, 0, 0, w, hs);
  return s;
}
function extrude(shape: THREE.Shape, depth: number): Geo {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

interface Opening { c: number; w: number; y0: number; hs: number }
/** A wall from 0 to len (local X), height h, with pointed-arch holes, centred on its thickness. */
function archWall(len: number, h: number, thick: number, openings: Opening[]): Geo {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, h); s.lineTo(0, h); s.lineTo(0, 0);
  for (const o of openings) {
    const hole = new THREE.Path();
    archOutline(hole, o.c, o.y0, o.w, o.hs);
    s.holes.push(hole);
  }
  return extrude(s, thick);
}

/** Tracery inside an opening: central mullion, two lancets' heads and an oculus. */
function tracery(k: Kit, o: Opening, thick: number, place: (g: Geo) => Geo) {
  const apex = o.y0 + o.hs + 0.866 * o.w;
  const mull = new THREE.BoxGeometry(0.35, apex - o.y0 - o.w * 0.3, thick * 0.6);
  mull.translate(o.c, o.y0 + (apex - o.y0 - o.w * 0.3) / 2, 0);
  k.add("trim", place(mull));
  const ring = new THREE.TorusGeometry(o.w * 0.2, 0.12, 6, 20);
  ring.translate(o.c, o.y0 + o.hs + o.w * 0.42, 0);
  k.add("trim", place(ring));
  for (const side of [-1, 1]) {
    const sw = o.w / 2 - 0.3;
    const arc = new THREE.TorusGeometry(sw * 0.62, 0.1, 4, 10, Math.PI);
    arc.translate(o.c + (side * o.w) / 4, o.y0 + o.hs, 0);
    k.add("trim", place(arc));
  }
}

function rose(k: Kit, r: number, u: number, h: number, v: number, angle: number) {
  const disc = new THREE.CylinderGeometry(r, r, 0.3, 28);
  disc.rotateX(Math.PI / 2);
  k.facing("glass", disc, u, h, v, angle);
  const frame = new THREE.TorusGeometry(r, 0.35, 6, 32);
  k.facing("trim", frame, u, h, v, angle);
  const inner = new THREE.TorusGeometry(r * 0.35, 0.16, 6, 20);
  k.facing("trim", inner, u, h, v, angle);
  for (let i = 0; i < 12; i++) {
    const spoke = new THREE.BoxGeometry(0.14, r * 0.65, 0.4);
    spoke.translate(0, r * 0.35 + r * 0.325, 0);
    spoke.rotateZ((i * Math.PI) / 6);
    k.facing("trim", spoke, u, h, v, angle);
  }
}

function lancet(k: Kit, w: number, hs: number, u: number, h: number, v: number, angle: number) {
  k.facing("glass", extrude(archShape(w, hs), 0.25), u, h, v, angle);
}

/** Flat stone terrace roof with a low parapet. */
function terrace(k: Kit, u0: number, u1: number, v0: number, v1: number, h: number) {
  k.box("roof", u0, u1, v0, v1, h, h + 0.6);
  const t = 0.5, p = 1.1;
  k.box("trim", u0, u1, v0, v0 + t, h, h + p);
  k.box("trim", u0, u1, v1 - t, v1, h, h + p);
  k.box("trim", u0, u0 + t, v0, v1, h, h + p);
  k.box("trim", u1 - t, u1, v0, v1, h, h + p);
}

// Facing angles (rotation about Y of an element whose normal is +Z):
const FACE_NEG_V = 0; // looks towards -v (south-east)
const FACE_POS_V = Math.PI; // towards +v (north-west)
const FACE_NEG_U = -Math.PI / 2; // towards -u (south-west)

function cloister(k: Kit) {
  const H = 12.5, T = 1.2;
  // Outer south-east wall: the great traceried windows looking over the city.
  const big: Opening[] = [];
  for (let i = 0; i < 7; i++) big.push({ c: 6 + i * 7.2, w: 4.6, y0: 2.2, hs: 3.2 });
  const se = archWall(56, H, T, big);
  se.translate(0, 0, -T / 2);
  k.add("stone", se);
  for (const o of big) tracery(k, o, T, (g) => g.translate(0, 0, -T / 2));
  // Outer south-west and north-west walls with small windows.
  const sw = archWall(70, H, T, [0, 1, 2, 3, 4, 5, 6].map((i) => ({ c: 9 + i * 9, w: 1.3, y0: 6.5, hs: 1.6 })));
  sw.rotateY(Math.PI / 2);
  sw.translate(T / 2, 0, 0);
  k.add("stone", sw);
  const nw = archWall(56, H, T, [0, 1, 2, 3, 4].map((i) => ({ c: 8 + i * 10, w: 1.3, y0: 6.5, hs: 1.6 })));
  nw.translate(0, 0, -70 + T / 2);
  k.add("stone", nw);
  // Inner arcades around the garden (courtyard u 8–48, v 8–62).
  const arcade = (len: number, bays: number) => {
    const bw = len / bays;
    const os: Opening[] = [];
    for (let i = 0; i < bays; i++) os.push({ c: bw * (i + 0.5), w: bw - 1.6, y0: 0.9, hs: 3.6 });
    return { g: archWall(len, 10.5, 1, os), os };
  };
  const a1 = arcade(40, 6);
  a1.g.translate(8, 0, -8);
  k.add("stone", a1.g);
  for (const o of a1.os) tracery(k, o, 1, (g) => g.translate(8, 0, -8));
  const a2 = arcade(40, 6);
  a2.g.translate(8, 0, -62);
  k.add("stone", a2.g);
  for (const o of a2.os) tracery(k, o, 1, (g) => g.translate(8, 0, -62));
  for (const u of [8, 48]) {
    const a = arcade(54, 8);
    a.g.rotateY(Math.PI / 2);
    a.g.translate(u, 0, -8);
    k.add("stone", a.g);
    for (const o of a.os) tracery(k, o, 1, (g) => { g.rotateY(Math.PI / 2); return g.translate(u, 0, -8); });
  }
  // Courtyard buttresses.
  for (let i = 0; i <= 6; i++) { const u = 8 + (40 / 6) * i; k.box("stone", u - 0.5, u + 0.5, 6.6, 8, 0, 9); k.box("stone", u - 0.5, u + 0.5, 62, 63.4, 0, 9); }
  for (let i = 0; i <= 8; i++) { const v = 8 + (54 / 8) * i; k.box("stone", 6.6, 8, v - 0.5, v + 0.5, 0, 9); k.box("stone", 48, 49.4, v - 0.5, v + 0.5, 0, 9); }
  // Gallery roofs (terraces) and courtyard parapet.
  terrace(k, 0, 56, 0, 8.5, H);
  terrace(k, 0, 56, 61.5, 70, H);
  terrace(k, 0, 8.5, 8.5, 61.5, H);
  terrace(k, 47.5, 56, 8.5, 61.5, H);
  k.box("stone", 8, 48, 7.4, 8.6, 10.5, H);
  k.box("stone", 8, 48, 61.4, 62.6, 10.5, H);
  k.box("stone", 7.4, 8.6, 8, 62, 10.5, H);
  k.box("stone", 47.4, 48.6, 8, 62, 10.5, H);
  // Floors: galleries paved, courtyard garden with a well.
  k.box("roof", 0, 56, 0, 70, -0.6, 0.05);
  k.box("garden", 8.6, 47.4, 8.6, 61.4, 0.05, 0.12);
  k.octa("stone", 28, 35, 1.2, 0.1, 1.0);
}

function bellTower(k: Kit) {
  const R = 5.3;
  k.octa("stone", 0, 0, 6.0, -1, 5);
  k.octa("stone", 0, 0, R, 5, 42.5);
  for (const h of [16, 29, 42]) k.octa("trim", 0, 0, R + 0.3, h, h + 0.6);
  const ap = R * Math.cos(Math.PI / 8);
  for (let f = 0; f < 8; f++) {
    const a = (f * Math.PI) / 4;
    const du = Math.sin(a), dv = -Math.cos(a);
    // Narrow slits on the shaft, two tall pointed openings per face at the belfry.
    for (const h of [9, 21, 34]) lancet(k, 0.55, 1.6, du * (ap + 0.05), h, dv * (ap + 0.05), a);
  }
  k.octa("stone", 0, 0, R - 0.15, 42.5, 53.5);
  // Re-draw the belfry openings over the thinner stage.
  const ap2 = (R - 0.15) * Math.cos(Math.PI / 8);
  for (let f = 0; f < 8; f++) {
    const a = (f * Math.PI) / 4;
    k.facing("void", extrude(archShape(2.2, 4.4), 0.3), Math.sin(a) * (ap2 + 0.02), 44.5, -Math.cos(a) * (ap2 + 0.02), a);
  }
  k.octa("trim", 0, 0, R + 0.5, 53.5, 54.6);
  // Corner pinnacles around the top terrace.
  for (let f = 0; f < 8; f++) {
    const a = (f * Math.PI) / 4 + Math.PI / 8;
    const u = Math.sin(a) * (R + 0.1), v = -Math.cos(a) * (R + 0.1);
    k.octa("stone", u, v, 0.45, 54.6, 57.2);
    k.pyramid("trim", u, v, 0.55, 57.2, 59.4);
  }
  // Openwork octagonal lantern (templet) crowning the tower.
  const r2 = 2.7;
  for (let f = 0; f < 8; f++) {
    const a = (f * Math.PI) / 4 + Math.PI / 8;
    k.octa("stone", Math.sin(a) * r2, -Math.cos(a) * r2, 0.28, 54.6, 58.2);
  }
  k.octa("trim", 0, 0, r2 + 0.35, 58.2, 58.9);
  k.pyramid("stone", 0, 0, r2 + 0.2, 58.9, 61.2);
  k.octa("void", 0, 0, 1.6, 54.6, 58.2);
}

function church(k: Kit) {
  const HN = 24, HA = 16.5, HT = 24;
  // Side aisles and central nave (u 56–82.5).
  k.box("stone", 56, 82.5, 14, 24.5, 0, HA);
  k.box("stone", 56, 82.5, 41.5, 52, 0, HA);
  k.box("stone", 56, 82.5, 24.5, 41.5, 0, HN);
  terrace(k, 56, 82.5, 14, 24.5, HA);
  terrace(k, 56, 82.5, 41.5, 52, HA);
  terrace(k, 56, 82.5, 24.5, 41.5, HN);
  // Side chapels on the north-west flank.
  k.box("stone", 61, 80, 52, 56, 0, 10.5);
  terrace(k, 61, 80, 52, 56, 10.5);
  // Buttresses and windows along the aisles (4 bays).
  for (let i = 0; i <= 4; i++) {
    const u = 56 + i * 6.625;
    k.box("stone", u - 0.9, u + 0.9, 11.8, 14, 0, HA - 1.5);
    if (i > 0 && i < 4) k.box("stone", u - 0.7, u + 0.7, 22.3, 24.5, HA, HN - 1.5);
    if (i > 0 && i < 4) k.box("stone", u - 0.7, u + 0.7, 41.5, 43.7, HA, HN - 1.5);
  }
  for (let i = 0; i < 4; i++) {
    const u = 56 + (i + 0.5) * 6.625;
    lancet(k, 1.8, 3.4, u, 7.5, 13.85, FACE_NEG_V);
    lancet(k, 1.8, 3.4, u, 7.5, 52.15, FACE_POS_V);
    lancet(k, 1.6, 2.4, u, HA + 1.5, 24.35, FACE_NEG_V);
    lancet(k, 1.6, 2.4, u, HA + 1.5, 41.65, FACE_POS_V);
  }
  // West façade towards the cloister: Porta dels Apòstols and the great rose window.
  for (let i = 0; i < 5; i++) {
    const w = 8.5 - i * 1.1;
    const ring = new THREE.TorusGeometry(w / 2, 0.28, 6, 24, Math.PI);
    k.facing("trim", ring, 55.6 - i * 0.08, 6.8, 33, FACE_NEG_U);
  }
  k.facing("void", extrude(archShape(4.2, 4.2), 0.3), 55.85, 0, 33, FACE_NEG_U);
  // Gable over the portal (wimperga).
  const gable = new THREE.Shape();
  gable.moveTo(-5.2, 0); gable.lineTo(5.2, 0); gable.lineTo(0, 3.2); gable.lineTo(-5.2, 0);
  k.facing("trim", extrude(gable, 0.8), 55.3, 8.9, 33, FACE_NEG_U);
  for (const s of [-1, 1]) { k.box("trim", 54.6, 55.6, 33 + s * 5.6 - 0.5, 33 + s * 5.6 + 0.5, 0, 10.4); k.pyramid("trim", 55.1, 33 + s * 5.6, 0.7, 10.4, 12.2); }
  rose(k, 3.4, 55.8, 19.2, 33, FACE_NEG_U);

  // Transept (u 82.5–99, v 7–65.3) with rose windows at both ends.
  k.box("stone", 82.5, 99, 7, 65.3, 0, HT);
  terrace(k, 82.5, 99, 7, 65.3, HT);
  rose(k, 3.0, 90.75, 16.5, 6.85, FACE_NEG_V);
  rose(k, 3.0, 90.75, 16.5, 65.45, FACE_POS_V);
  for (const v of [7, 65.3]) {
    const s = v < 30 ? -1 : 1;
    k.box("stone", 82.5, 84.3, v, v + s * 2.4, 0, HT - 2);
    k.box("stone", 97.2, 99, v, v + s * 2.4, 0, HT - 2);
    lancet(k, 1.7, 3.2, 90.75, 5, v + s * 0.15, s < 0 ? FACE_NEG_V : FACE_POS_V);
  }

  // Cimbori: octagonal lantern over the crossing.
  const cu = 90.75, cv = 33, cr = 7.6;
  k.octa("stone", cu, cv, cr, HT, 36);
  k.octa("trim", cu, cv, cr + 0.35, 35.6, 36.4);
  k.pyramid("roof", cu, cv, cr + 0.2, 36.4, 39.2);
  const cap = cr * Math.cos(Math.PI / 8);
  for (let f = 0; f < 8; f++) {
    const a = (f * Math.PI) / 4;
    lancet(k, 1.9, 3.0, cu + Math.sin(a) * (cap + 0.05), 27.3, cv - Math.cos(a) * (cap + 0.05), a);
    const b = a + Math.PI / 8;
    const pu = cu + Math.sin(b) * (cr + 0.2), pv = cv - Math.cos(b) * (cr + 0.2);
    k.octa("stone", pu, pv, 0.4, 33, 37.5);
    k.pyramid("trim", pu, pv, 0.5, 37.5, 39.6);
  }

  // Apses: main one in the axis, two smaller on each side.
  const apse = (v: number, r: number, straight: number, h: number, win: boolean) => {
    k.box("stone", 99, 99 + straight, v - r, v + r, 0, h);
    const half = new THREE.CylinderGeometry(r, r, h, 7, 1, false, 0, Math.PI);
    half.translate(99 + straight, h / 2, -v);
    k.add("stone", half);
    const top = new THREE.CylinderGeometry(r, r, 0.6, 7, 1, false, 0, Math.PI);
    top.translate(99 + straight, h + 0.3, -v);
    k.add("roof", top);
    k.box("roof", 99, 99 + straight, v - r, v + r, h, h + 0.6);
    if (win) {
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * (i + 1)) / 6; // around the half-cylinder (0 = +Z side)
        const nu = Math.sin(a), nv = -Math.cos(a);
        lancet(k, 1.5, 3.6, 99 + straight + nu * (r * 0.95 + 0.05), h * 0.38, v + nv * (r * 0.95 + 0.05), a);
        const b = a + Math.PI / 12;
        const bu = 99 + straight + Math.sin(b) * r, bv = v - Math.cos(b) * r;
        k.box("stone", bu - 0.6, bu + 0.6, bv - 0.6, bv + 0.6, 0, h - 1.2);
      }
    }
  };
  apse(33, 7.4, 8.5, 20, true);
  apse(22.8, 4.2, 5, 15.5, true);
  apse(43.2, 4.2, 5, 15.5, true);
  apse(13.6, 3.4, 3.6, 12, false);
  apse(52.4, 3.4, 3.6, 12, false);

  // Porta dels Fillols: gabled porch on the south-east flank of the nave.
  k.box("stone", 64.5, 74.5, 9.6, 14, 0, 10);
  const pg = new THREE.Shape();
  pg.moveTo(-5.4, 0); pg.lineTo(5.4, 0); pg.lineTo(0, 4.2); pg.lineTo(-5.4, 0);
  k.facing("roof", extrude(pg, 4.6), 69.5, 10, 11.8, FACE_NEG_V);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.TorusGeometry(3.2 - i * 0.55, 0.22, 6, 20, Math.PI);
    k.facing("trim", ring, 69.5, 5.2, 9.5 - i * 0.06, FACE_NEG_V);
  }
  k.facing("void", extrude(archShape(3.6, 3.4), 0.3), 69.5, 0, 9.45, FACE_NEG_V);
}

/** Build the Seu Vella group positioned on the hill. */
export function buildSeuVella(hm: Heightmap): { group: THREE.Group; base: number } {
  // Floor level: highest ground under the church and cloister (the DEM is bare earth).
  let base = -Infinity;
  for (let u = 0; u <= 110; u += 5) for (let v = 0; v <= 66; v += 5) {
    const p = seuToWorld(u, v);
    base = Math.max(base, hm.at(p.x, p.n));
  }
  base += 0.3;
  const k = new Kit();
  cloister(k);
  bellTower(k);
  church(k);
  // Podium: retaining platform under the complex, down to the slope.
  k.box("trim", -2, 101, -2, 67, -30, -0.6);
  k.box("trim", 99, 116, 3, 63, -30, -0.6);

  const group = new THREE.Group();
  group.name = "seu-vella";
  for (const key of Object.keys(k.parts) as MatKey[]) {
    if (!k.parts[key].length) continue;
    const geo = mergeGeometries(k.parts[key].map((g) => { g.deleteAttribute("uv"); return g; }), false);
    if (!geo) continue;
    const m = new THREE.Mesh(geo, MATS[key]);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  const o = seuToWorld(0, 0);
  group.position.set(o.x, base, -o.n);
  group.rotation.y = THETA;
  return { group, base };
}

/** Night lighting for the monument: warm floodlit stone and glowing windows. */
export function setSeuNight(t: number) {
  MATS.stone.emissive.setRGB(0.55, 0.38, 0.18).multiplyScalar(t * 0.35);
  MATS.trim.emissive.setRGB(0.55, 0.38, 0.18).multiplyScalar(t * 0.3);
  MATS.glass.emissive.setRGB(1.0, 0.7, 0.35).multiplyScalar(t * 0.8);
}

/** Castell del Rei – la Suda: extruded OSM footprint with battlements and corner towers. */
export function buildSuda(osm: OsmData, hm: Heightmap): { group: THREE.Group; ring: number[] } | null {
  const way = osm.seu.ways.find((w) => w.id === 336837053);
  if (!way) return null;
  const p = way.p;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < p.length - 2; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1]));
  let gmin = Infinity, gmax = -Infinity;
  for (const q of pts) { const g = hm.at(q.x, q.y); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
  const H = 13;
  const top = gmax + H;
  const shape = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: top - (gmin - 3), bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, gmin - 3, 0);
  const parts: Geo[] = [geo.toNonIndexed()];
  // Battlements along the perimeter.
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = a.distanceTo(b);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    for (let s = 1; s < len; s += 2.4) {
      const m = new THREE.BoxGeometry(1.3, 1.3, 0.9);
      m.rotateY(ang);
      m.translate(a.x + ((b.x - a.x) * s) / len, top + 0.65, -(a.y + ((b.y - a.y) * s) / len));
      parts.push(m.toNonIndexed());
    }
  }
  // Square towers at the four extreme corners of the footprint.
  const ext = [
    pts.reduce((m, q) => (q.x + q.y < m.x + m.y ? q : m)),
    pts.reduce((m, q) => (q.x + q.y > m.x + m.y ? q : m)),
    pts.reduce((m, q) => (q.x - q.y < m.x - m.y ? q : m)),
    pts.reduce((m, q) => (q.x - q.y > m.x - m.y ? q : m)),
  ];
  for (const c of ext) {
    const t = new THREE.BoxGeometry(8, top + 5 - (gmin - 3), 8);
    t.rotateY(0.2);
    t.translate(c.x, (top + 5 + gmin - 3) / 2, -c.y);
    parts.push(t.toNonIndexed());
    for (let i = 0; i < 4; i++) for (let s = -1; s <= 1; s += 2) {
      const m = new THREE.BoxGeometry(1.4, 1.3, 1.4);
      const off = new THREE.Vector3(s * 2.6, 0, 3.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), (i * Math.PI) / 2 + 0.2);
      m.translate(c.x + off.x, top + 5.65, -c.y + off.z);
      parts.push(m.toNonIndexed());
    }
  }
  const merged = mergeGeometries(parts.map((g) => { g.deleteAttribute("uv"); return g; }), false)!;
  merged.computeVertexNormals();
  const mesh = new THREE.Mesh(merged, MATS.stone);
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = "suda";
  group.add(mesh);
  return { group, ring: p };
}
