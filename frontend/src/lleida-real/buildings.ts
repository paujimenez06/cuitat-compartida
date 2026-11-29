import * as THREE from "three";
import type { BuildingData, Heightmap } from "./data";
import { insideFlat } from "./data";

// Catastro currentUse codes (scripts/lleida-real/build-buildings.mjs).
const USE_RES = 1, USE_AGRI = 2, USE_IND = 3, USE_OFFICE = 4, USE_RETAIL = 5, USE_PUBLIC = 6;

const FACADES = [0xe2d4b6, 0xd9c4a0, 0xe8dfcc, 0xcfb08a, 0xc29a77, 0xd8cdb9, 0xeae4d6, 0xc7a98a, 0xb98a6c, 0xdccfb2];
const ROOF_FLAT = [0xb3aca1, 0xa9a399, 0xbdb6aa, 0x9f9a92];
const ROOF_TILE = [0xa8644a, 0x9c5a43, 0xb37152, 0x93604b];

function hash(i: number): number {
  const s = Math.sin(i * 91.345 + 47.853) * 43758.5453;
  return s - Math.floor(s);
}

export function buildingHeight(floors: number, use: number): number {
  // Industrial parts with many "floors" are silos (grid of cells): the count is only a height proxy.
  if (use === USE_IND) return floors === 1 ? 8.5 : floors > 8 ? Math.min(floors * 1.2, 52) : 4.5 * floors;
  if (use === USE_AGRI) return floors === 1 ? 5 : 3.4 * floors;
  if (use === USE_PUBLIC) return 4.2 * floors + 0.6;
  return 3.05 * floors + 1.1;
}

export interface BuildingLayer {
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  uniforms: { uNight: { value: number } };
}

/**
 * Extrude every Catastro building part. Walls carry a facade attribute (u along the wall, height, kind)
 * that a small shader patch turns into windows per floor and lit windows at night.
 */
export function buildBuildings(bld: BuildingData, hm: Heightmap, exclude: number[][], skip?: (x: number, n: number) => boolean): BuildingLayer {
  const CH = 700; // chunk size in metres for culling
  type Acc = { pos: number[]; col: number[]; fac: number[] };
  const chunks = new Map<string, Acc>();
  const color = new THREE.Color();
  const tmpContour: THREE.Vector2[] = [];

  for (let p = 0; p < bld.count; p++) {
    const r0 = bld.ringStart[p], r1 = bld.ringStart[p + 1];
    const s0 = bld.vertStart[r0], e0 = bld.vertStart[r0 + 1];
    // Centroid of the outer ring.
    let cx = 0, cn = 0;
    for (let v = s0; v < e0; v++) { cx += bld.xy[v * 2]; cn += bld.xy[v * 2 + 1]; }
    cx /= e0 - s0; cn /= e0 - s0;
    if (exclude.some((ring) => insideFlat(cx, cn, ring)) || skip?.(cx, cn)) continue;

    const floors = bld.floors[p], use = bld.use[p];
    const H = buildingHeight(floors, use);
    let gmin = Infinity, gsum = 0, gc = 0;
    for (let r = r0; r < r1; r++) {
      if (r !== r0) break;
      for (let v = bld.vertStart[r]; v < bld.vertStart[r + 1]; v++) {
        const g = hm.at(bld.xy[v * 2], bld.xy[v * 2 + 1]);
        gmin = Math.min(gmin, g); gsum += g; gc++;
      }
    }
    const base = gmin - 1.5;
    const top = gsum / gc + H;

    const key = `${Math.floor(cx / CH)},${Math.floor(cn / CH)}`;
    let acc = chunks.get(key);
    if (!acc) chunks.set(key, (acc = { pos: [], col: [], fac: [] }));

    const seed = hash(p + 1);
    const kind = use === USE_IND ? 2 : use === USE_AGRI ? (floors > 1 ? 1 : 0) : use === USE_PUBLIC ? 3 : floors >= 1 ? 1 : 0;
    const facade = use === USE_IND ? (seed < 0.5 ? 0xc9cdd1 : seed < 0.8 ? 0xd8d4cc : 0xaab5bf)
      : use === USE_AGRI ? 0xcdb38b
      : use === USE_PUBLIC ? 0xe6dccb
      : use === USE_OFFICE || use === USE_RETAIL ? (seed < 0.5 ? 0xd9d6d0 : 0xc8ccd0)
      : FACADES[Math.floor(seed * FACADES.length)];
    const tiled = (use === USE_RES || use === USE_AGRI) && floors <= 3 && (bld.year[p] < 1975 || floors <= 2) && hash(p * 7) < 0.75;
    const roof = use === USE_IND ? (seed < 0.6 ? 0xa7adb2 : 0xc4c6c4) : tiled ? ROOF_TILE[Math.floor(hash(p * 3) * 4)] : ROOF_FLAT[Math.floor(hash(p * 5) * 4)];

    // Walls.
    color.setHex(facade);
    const shade = 0.92 + hash(p * 11) * 0.12;
    const wr = color.r * shade, wg = color.g * shade, wb = color.b * shade;
    let u = seed * 1000;
    for (let r = r0; r < r1; r++) {
      const s = bld.vertStart[r], e = bld.vertStart[r + 1];
      // Outer rings counter-clockwise, holes clockwise, so every wall faces outwards.
      let area = 0;
      for (let v = s; v < e; v++) {
        const w = v + 1 < e ? v + 1 : s;
        area += bld.xy[v * 2] * bld.xy[w * 2 + 1] - bld.xy[w * 2] * bld.xy[v * 2 + 1];
      }
      const flip = (r === r0) !== (area > 0);
      for (let q = 0; q < e - s; q++) {
        const v = flip ? e - 1 - q : s + q;
        const w = flip ? (v - 1 >= s ? v - 1 : e - 1) : (v + 1 < e ? v + 1 : s);
        const ax = bld.xy[v * 2], an = bld.xy[v * 2 + 1], bx = bld.xy[w * 2], bn = bld.xy[w * 2 + 1];
        const len = Math.hypot(bx - ax, bn - an);
        if (len < 0.05) continue;
        // Two triangles: (a,base) (b,base) (b,top) / (a,base) (b,top) (a,top). Catastro rings are CCW from above → outward winding.
        acc.pos.push(ax, base, -an, bx, base, -bn, bx, top, -bn, ax, base, -an, bx, top, -bn, ax, top, -an);
        for (let k = 0; k < 6; k++) acc.col.push(wr, wg, wb);
        const ub = u + len;
        // facade attr: u (m along wall), y (m above the floor of the building at street level), kind
        const yb = base - (gsum / gc), yt = top - (gsum / gc);
        acc.fac.push(u, yb, kind, ub, yb, kind, ub, yt, kind, u, yb, kind, ub, yt, kind, u, yt, kind);
        u = ub + 0.37;
      }
    }
    // Roof.
    color.setHex(roof);
    const rs = 0.94 + hash(p * 13) * 0.1;
    const rr = color.r * rs, rgc = color.g * rs, rb = color.b * rs;
    const rings: THREE.Vector2[][] = [];
    for (let r = r0; r < r1; r++) {
      const ring: THREE.Vector2[] = r === r0 ? tmpContour : [];
      ring.length = 0;
      for (let v = bld.vertStart[r]; v < bld.vertStart[r + 1]; v++) ring.push(new THREE.Vector2(bld.xy[v * 2], bld.xy[v * 2 + 1]));
      rings.push(ring);
    }
    const tris = THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1));
    const all = rings.flat();
    for (const [a, b, c] of tris) {
      const ccw = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[c].x - all[a].x) * (all[b].y - all[a].y) > 0;
      for (const q of ccw ? [a, b, c] : [a, c, b]) {
        acc.pos.push(all[q].x, top, -all[q].y);
        acc.col.push(rr, rgc, rb);
        acc.fac.push(0, 0, 0);
      }
    }
  }

  const uniforms = { uNight: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aFacade;\nvarying vec3 vFacade;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacade = aFacade;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vFacade;
uniform float uNight;
float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float winMask = 0.0; float winLit = 0.0;
if (vFacade.z > 0.5) {
  float kind = vFacade.z;
  float fh = kind > 2.5 ? 4.2 : 3.05;
  float g0 = kind > 2.5 ? 4.8 : 4.15;
  float bayW = kind > 2.5 ? 4.0 : 3.3;
  float y = vFacade.y - g0;
  float level = floor(y / fh);
  float fy = fract(y / fh);
  float fx = fract(vFacade.x / bayW);
  vec2 cell = vec2(floor(vFacade.x / bayW), level);
  float fade = 1.0 - smoothstep(500.0, 1600.0, length(vViewPosition));
  if (kind > 1.5 && kind < 2.5) {
    // Industrial: horizontal metal panels.
    float band = step(0.94, fract(vFacade.y / 1.1));
    diffuseColor.rgb *= 1.0 - band * 0.12 * fade;
  } else if (y > 0.0) {
    winMask = step(0.28, fx) * step(fx, 0.74) * step(0.28, fy) * step(fy, 0.84);
    // Balcony slab under the windows of residential floors.
    float slab = step(0.2, fy) * step(fy, 0.26) * step(0.2, fx) * step(fx, 0.82) * step(kind, 1.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.78, slab * fade);
  } else if (vFacade.y > 0.0) {
    // Ground floor: shop fronts and doors.
    float gy = vFacade.y / g0;
    winMask = step(0.08, fx) * step(fx, 0.92) * step(0.04, gy) * step(gy, 0.78);
  }
  winLit = step(0.58, fhash(cell + floor(vFacade.x / 997.0)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.2, 0.24), winMask * 0.88 * fade);
}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * winMask * winLit * uNight * 1.6;`,
      );
  };

  const group = new THREE.Group();
  group.name = "buildings";
  for (const acc of chunks.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(acc.col, 3));
    g.setAttribute("aFacade", new THREE.Float32BufferAttribute(acc.fac, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  return { group, material, uniforms };
}
