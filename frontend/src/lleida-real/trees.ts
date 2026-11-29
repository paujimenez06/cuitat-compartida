import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Heightmap, OsmData } from "./data";
import { insideFlat } from "./data";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function colored(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g.index ? g.toNonIndexed() : g;
}

/** Instanced trees: broadleaf in parks, pines on the hills and forests, cypresses in cemeteries, fruit trees in the orchards. */
export function buildTrees(osm: OsmData, hm: Heightmap, center: { x: number; n: number }, skip?: (x: number, n: number) => boolean): THREE.Group {
  const rand = rng(7);
  const broad = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.25, 0.35, 3, 5).translate(0, 1.5, 0), 0x6b4f37),
    colored(new THREE.IcosahedronGeometry(2.6, 0).translate(0, 4.6, 0), 0xffffff),
  ])!;
  const pine = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.25, 0.35, 4, 5).translate(0, 2, 0), 0x6b4f37),
    colored(new THREE.IcosahedronGeometry(2.4, 0).scale(1.3, 0.75, 1.3).translate(0, 6.2, 0), 0xffffff),
  ])!;
  const cypress = colored(new THREE.ConeGeometry(1.0, 9, 6).translate(0, 4.5, 0), 0xffffff);
  const fruit = colored(new THREE.OctahedronGeometry(1.7, 0).scale(1, 0.8, 1).translate(0, 1.9, 0), 0xffffff);

  const sets: Record<string, { geo: THREE.BufferGeometry; m: THREE.Matrix4[]; c: THREE.Color[] }> = {
    broad: { geo: broad, m: [], c: [] },
    pine: { geo: pine, m: [], c: [] },
    cypress: { geo: cypress, m: [], c: [] },
    fruit: { geo: fruit, m: [], c: [] },
  };
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const put = (set: string, x: number, n: number, s: number, hex: number) => {
    if (skip?.(x, n)) return;
    const S = sets[set];
    q.setFromAxisAngle(up, rand() * Math.PI * 2);
    S.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, hm.at(x, n) - 0.2, -n), q, new THREE.Vector3(s, s * (0.85 + rand() * 0.3), s)));
    S.c.push(new THREE.Color(hex).offsetHSL((rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.08));
  };
  const LIMITS: Record<string, number> = { broad: 70000, pine: 50000, cypress: 6000, fruit: 160000 };
  for (const a of osm.areas) {
    const spec =
      a.k === "park" ? { set: "broad", per: 140, hex: 0x5f8a3f, s: 1 } :
      a.k === "forest" ? { set: "pine", per: 70, hex: 0x4c6e3a, s: 1.05 } :
      a.k === "scrub" ? { set: "pine", per: 260, hex: 0x6d7f48, s: 0.6 } :
      a.k === "cemetery" ? { set: "cypress", per: 160, hex: 0x2f4f2c, s: 1 } :
      a.k === "golf" ? { set: "broad", per: 700, hex: 0x5f8a3f, s: 1.1 } :
      a.k === "orchard" ? { set: "fruit", per: 0, hex: 0x6f8f3e, s: 1 } : null;
    if (!spec) continue;
    const ring = a.o[0];
    let minX = Infinity, maxX = -Infinity, minN = Infinity, maxN = -Infinity;
    for (let k = 0; k < ring.length; k += 2) {
      minX = Math.min(minX, ring[k]); maxX = Math.max(maxX, ring[k]);
      minN = Math.min(minN, ring[k + 1]); maxN = Math.max(maxN, ring[k + 1]);
    }
    const inside = (x: number, n: number) => a.o.some((r) => insideFlat(x, n, r)) && !a.i.some((r) => insideFlat(x, n, r));
    if (spec.set === "fruit") {
      // Orchards near the city as regular rows of fruit trees.
      if (Math.hypot((minX + maxX) / 2 - center.x, (minN + maxN) / 2 - center.n) > 4500) continue;
      for (let x = minX + 3; x < maxX; x += 6) for (let n = minN + 2.5; n < maxN; n += 5) {
        if (sets.fruit.m.length >= LIMITS.fruit) break;
        if (inside(x, n)) put("fruit", x + (rand() - 0.5) * 0.6, n + (rand() - 0.5) * 0.6, 0.8 + rand() * 0.3, spec.hex);
      }
      continue;
    }
    const area = (maxX - minX) * (maxN - minN);
    const count = Math.min(Math.round(area / spec.per), 6000);
    for (let i = 0; i < count; i++) {
      if (sets[spec.set].m.length >= LIMITS[spec.set]) break;
      const x = minX + rand() * (maxX - minX), n = minN + rand() * (maxN - minN);
      if (inside(x, n)) put(spec.set, x, n, spec.s * (0.75 + rand() * 0.5), spec.hex);
    }
  }
  const group = new THREE.Group();
  group.name = "trees";
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  for (const S of Object.values(sets)) {
    if (!S.m.length) continue;
    const im = new THREE.InstancedMesh(S.geo, mat, S.m.length);
    S.m.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, S.c[i]); });
    im.castShadow = true;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    group.add(im);
  }
  return group;
}
