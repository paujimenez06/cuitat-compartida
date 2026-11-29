import * as THREE from "three";
import type { Heightmap, Label, OsmData, Road } from "./data";

interface Pt { x: number; n: number; y: number }

// Distance (m) up to which a street name is drawn, per road class.
const NAME_RANGE = [3500, 3000, 2600, 2200, 1700, 1200, 1100, 700, 600, 500, 380, 380, 900, 0];

/**
 * Street names painted flat on the asphalt, reading left to right, fading with distance.
 * All names share canvas atlas pages; each page is one mesh.
 */
export function buildStreetNames(named: { road: Road; pts: Pt[] }[], osm: OsmData, unitsPerMetre = 1): THREE.Group {
  const group = new THREE.Group();
  group.name = "street-names";
  const PAGE = 2048, ROW = 56, FONT = 40;
  type Page = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; x: number; y: number; pos: number[]; uv: number[]; ctr: number[]; idx: number[] };
  const pages: Page[] = [];
  const slots = new Map<string, { page: Page; u0: number; v0: number; u1: number; v1: number; aspect: number }>();
  const newPage = (): Page => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PAGE;
    const ctx = canvas.getContext("2d")!;
    ctx.font = `600 ${FONT}px "Inter", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const p = { canvas, ctx, x: 0, y: 0, pos: [], uv: [], ctr: [], idx: [] };
    pages.push(p);
    return p;
  };
  const slotFor = (text: string, ref: boolean) => {
    const key = (ref ? "#" : "") + text;
    const have = slots.get(key);
    if (have) return have;
    let page = pages.at(-1) ?? newPage();
    const w = Math.ceil(page.ctx.measureText(text).width) + 24;
    if (page.x + w > PAGE) { page.x = 0; page.y += ROW; }
    if (page.y + ROW > PAGE) { page = newPage(); }
    const { ctx } = page;
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = ref ? "rgba(20,50,120,0.9)" : "rgba(30,32,36,0.85)";
    ctx.fillStyle = ref ? "#ffffff" : "#fbf7ee";
    ctx.strokeText(text, page.x + 12, page.y + ROW / 2);
    ctx.fillText(text, page.x + 12, page.y + ROW / 2);
    const slot = { page, u0: page.x / PAGE, u1: (page.x + w) / PAGE, v0: 1 - (page.y + ROW) / PAGE, v1: 1 - page.y / PAGE, aspect: w / ROW };
    page.x += w;
    slots.set(key, slot);
    return slot;
  };

  // Group the ways by name and keep labels apart along the same street.
  const placed = new Map<string, { x: number; n: number }[]>();
  for (const { road, pts } of named) {
    const isRef = road.n < 0;
    const text = isRef ? osm.names[road.r] : osm.names[road.n];
    if (!text || road.c === 13) continue;
    const height = Math.min(Math.max(road.w * 0.62, 2.6), 8);
    const slot = slotFor(text, isRef);
    const len = height * slot.aspect;
    // Walk the polyline looking for straight stretches long enough for the text.
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].n - pts[k - 1].n));
    const total = cum.at(-1)!;
    if (total < len * 1.1) continue;
    const spacing = Math.max(len * 3, 260);
    const list = placed.get(text) ?? [];
    for (let at = Math.min(total / 2, spacing / 2); at + len / 2 <= total; at += spacing) {
      const s0 = at - len / 2, s1 = at + len / 2;
      if (s0 < 0) continue;
      const pa = pointAt(pts, cum, s0), pb = pointAt(pts, cum, s1), pm = pointAt(pts, cum, at);
      // Straightness check: the midpoint must stay close to the chord.
      const chord = Math.hypot(pb.x - pa.x, pb.n - pa.n);
      const dev = Math.abs((pb.x - pa.x) * (pa.n - pm.n) - (pa.x - pm.x) * (pb.n - pa.n)) / (chord || 1);
      if (dev > height * 0.6) continue;
      if (list.some((q) => Math.hypot(q.x - pm.x, q.n - pm.n) < spacing * 0.8)) continue;
      list.push({ x: pm.x, n: pm.n });
      let dx = (pb.x - pa.x) / chord, dn = (pb.n - pa.n) / chord;
      let a = pa, b = pb;
      if (dx < 0 || (Math.abs(dx) < 0.02 && dn < 0)) { dx = -dx; dn = -dn; a = pb; b = pa; }
      const ox = -dn * height / 2, on = dx * height / 2;
      const page = slot.page;
      const base = page.pos.length / 3;
      const lift = 0.12;
      // Left-bottom, right-bottom, right-top, left-top (top = left of the reading direction).
      page.pos.push(a.x - ox, a.y + lift, -(a.n - on), b.x - ox, b.y + lift, -(b.n - on), b.x + ox, b.y + lift, -(b.n + on), a.x + ox, a.y + lift, -(a.n + on));
      page.uv.push(slot.u0, slot.v0, slot.u1, slot.v0, slot.u1, slot.v1, slot.u0, slot.v1);
      for (let k = 0; k < 4; k++) page.ctr.push(pm.x, pm.y, -pm.n, NAME_RANGE[road.c]);
      page.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    placed.set(text, list);
  }

  for (const page of pages) {
    const tex = new THREE.CanvasTexture(page.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(page.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(page.uv, 2));
    g.setAttribute("aCenter", new THREE.Float32BufferAttribute(page.ctr, 4));
    g.setIndex(page.idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uUnit: { value: unitsPerMetre } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec4 aCenter; uniform float uUnit; varying vec2 vUv; varying float vA;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){
          vUv = uv;
          float d = distance(cameraPosition, (modelMatrix * vec4(aCenter.xyz, 1.0)).xyz) / uUnit;
          vA = 1.0 - smoothstep(aCenter.w * 0.65, aCenter.w, d);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec2 vUv; varying float vA;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          vec4 c = texture2D(map, vUv);
          if (c.a * vA < 0.02) discard;
          gl_FragColor = vec4(c.rgb, c.a * vA);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 2;
    m.frustumCulled = false;
    group.add(m);
  }
  return group;
}

function pointAt(pts: Pt[], cum: number[], s: number): Pt {
  let k = 1;
  while (k < cum.length - 1 && cum[k] < s) k++;
  const t = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1);
  const a = pts[k - 1], b = pts[k];
  return { x: a.x + (b.x - a.x) * t, n: a.n + (b.n - a.n) * t, y: a.y + (b.y - a.y) * t };
}

// ---------------------------------------------------------------------------------------------
// Place labels (neighbourhoods, industrial estates, monuments, road numbers) as HTML overlays.

export interface PlaceLabel {
  el: HTMLElement;
  pos: THREE.Vector3;
  rank: number;
  range: number;
  w: number;
  h: number;
}

const RANGE_BY_RANK = [0, 15000, 9000, 2600, 1500, 1400, 3500];

export class PlaceLabels {
  readonly items: PlaceLabel[] = [];
  private v = new THREE.Vector3();
  enabled = true;

  constructor(private root: HTMLElement) {}

  add(text: string, kind: string, rank: number, pos: THREE.Vector3, range = RANGE_BY_RANK[rank] ?? 1500) {
    const el = document.createElement("div");
    el.className = `lbl lbl-${kind} lbl-r${rank}`;
    el.textContent = text;
    this.root.appendChild(el);
    this.items.push({ el, pos, rank, range, w: 0, h: 0 });
  }

  addAll(labels: Label[], hm: Heightmap) {
    for (const l of labels) {
      if (l.r === 0) continue;
      const lift = l.r <= 2 ? 30 : 12;
      this.add(l.t, l.k, l.r, new THREE.Vector3(l.x, hm.at(l.x, l.n) + lift, -l.n));
    }
  }

  /** Road numbers (A-2, LL-11, N-II…) as coloured shields along the carriageways. */
  addRoadRefs(osm: OsmData, hm: Heightmap) {
    const byRef = new Map<string, { x: number; n: number }[]>();
    for (const r of osm.roads) {
      if (r.r < 0 || r.c > 3 || r.t) continue;
      for (const ref of osm.names[r.r].split(";")) {
        const list = byRef.get(ref) ?? [];
        for (let k = 0; k < r.p.length; k += 2) {
          const x = r.p[k], n = r.p[k + 1];
          if (list.some((q) => Math.hypot(q.x - x, q.n - n) < 1800)) continue;
          list.push({ x, n });
        }
        byRef.set(ref, list);
      }
    }
    for (const [ref, list] of byRef) {
      const kind = /^A-|^AP-/.test(ref) ? "ref-a" : /^N-/.test(ref) ? "ref-n" : /^C-/.test(ref) ? "ref-c" : "ref-l";
      for (const p of list) this.add(ref, kind, 2, new THREE.Vector3(p.x, hm.at(p.x, p.n) + 8, -p.n), 9000);
    }
  }

  update(camera: THREE.PerspectiveCamera, width: number, height: number) {
    const occupied: [number, number, number, number][] = [];
    const camPos = camera.position;
    const order = this.items.slice().sort((a, b) => a.rank - b.rank);
    for (const it of order) {
      const d = it.pos.distanceTo(camPos);
      let show = this.enabled && d < it.range && d > 25;
      if (show) {
        this.v.copy(it.pos).project(camera);
        show = this.v.z < 1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
      }
      if (show) {
        const x = (this.v.x * 0.5 + 0.5) * width, y = (-this.v.y * 0.5 + 0.5) * height;
        if (!it.w) {
          it.el.style.display = "";
          it.w = it.el.offsetWidth || 80;
          it.h = it.el.offsetHeight || 18;
        }
        const box: [number, number, number, number] = [x - it.w / 2 - 4, y - it.h / 2 - 2, x + it.w / 2 + 4, y + it.h / 2 + 2];
        if (occupied.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) show = false;
        else {
          occupied.push(box);
          it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
          it.el.style.opacity = String(Math.min(1, (it.range - d) / (it.range * 0.25)));
        }
      }
      it.el.style.display = show ? "" : "none";
    }
  }
}
