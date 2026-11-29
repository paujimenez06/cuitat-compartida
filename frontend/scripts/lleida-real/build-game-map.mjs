// Converts the real-data Lleida (public/lleida-real/*) into the game's logical grid.
// Usage (from frontend/): node scripts/lleida-real/build-game-map.mjs
// Writes src/config/map-real.json (MapData + placement of the grid on the real city + cell remap of the configs)
// and src/config/map-real-city.json (every real street and building snapped to the grid, for "Lleida sencera").
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const PUB = path.join(ROOT, 'public/lleida-real');
const CFG = path.join(ROOT, 'src/config');
const BASE_ALT = 140;

// ---------- Grid placement ----------
// 128 × 96 cells of 20 m, turned 45° so the axes follow the streets of the centre (they run at 44–48°).
// +x points north-east (along the Segre, towards Pardinyes), +y south-east (across the river, towards Cappont):
// the default camera looks north-west at la Seu Vella from the Cappont bank.
const W = 128, H = 96, S = 20, ANGLE = Math.PI / 4;
const VS = 2.5; // vertical exaggeration of the real backdrop, so it matches the toy proportions of the game
const ex = { x: Math.cos(ANGLE), n: Math.sin(ANGLE) };
const ey = { x: Math.sin(ANGLE), n: -Math.cos(ANGLE) };
const SEU = { x: 274, n: 76 }; // bell tower of la Seu Vella (OSM)
const SEU_G = { gx: 87.5, gy: 22.5 }; // where it sits on the grid (corner coordinates)
const O = { x: SEU.x - SEU_G.gx * S * ex.x - SEU_G.gy * S * ey.x, n: SEU.n - SEU_G.gx * S * ex.n - SEU_G.gy * S * ey.n };
const toGrid = (x, n) => { const dx = x - O.x, dn = n - O.n; return { gx: (dx * ex.x + dn * ex.n) / S, gy: (dx * ey.x + dn * ey.n) / S }; };
const fromGrid = (gx, gy) => ({ x: O.x + gx * S * ex.x + gy * S * ey.x, n: O.n + gx * S * ex.n + gy * S * ey.n });
const centre = (i, j) => fromGrid(i + 0.5, j + 0.5);
const idx = (i, j) => j * W + i;
const inGrid = (i, j) => i >= 0 && j >= 0 && i < W && j < H;

// ---------- Data ----------
const tbuf = fs.readFileSync(path.join(PUB, 'terrain.bin'));
const dv = new DataView(tbuf.buffer, tbuf.byteOffset, tbuf.byteLength);
const NX = dv.getInt32(0, true), NZ = dv.getInt32(4, true), X0 = dv.getFloat32(8, true), N1 = dv.getFloat32(12, true), STEP = dv.getFloat32(16, true), MINH = dv.getFloat32(20, true);
const hq = new Uint16Array(tbuf.buffer.slice(tbuf.byteOffset + 24, tbuf.byteOffset + 24 + NX * NZ * 2));
const alt = (x, n) => {
  const fi = Math.min(Math.max((x - X0) / STEP, 0), NX - 1.001), fj = Math.min(Math.max((N1 - n) / STEP, 0), NZ - 1.001);
  const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
  const g = (ii, jj) => hq[jj * NX + ii] / 50 + MINH;
  return g(i, j) * (1 - a) * (1 - b) + g(i + 1, j) * a * (1 - b) + g(i, j + 1) * (1 - a) * b + g(i + 1, j + 1) * a * b;
};
const osm = JSON.parse(fs.readFileSync(path.join(PUB, 'osm.json'), 'utf8'));
const bbuf = fs.readFileSync(path.join(PUB, 'buildings.bin'));
const bab = bbuf.buffer.slice(bbuf.byteOffset, bbuf.byteOffset + bbuf.byteLength);
const bdv = new DataView(bab);
const P = bdv.getUint32(0, true), R = bdv.getUint32(4, true), V = bdv.getUint32(8, true);
let o = 12;
const floors = new Uint8Array(bab, o, P); o += P;
const use = new Uint8Array(bab, o, P); o += P;
o += P * 2; o = Math.ceil(o / 4) * 4;
const ringStart = new Uint32Array(bab, o, P + 1); o += (P + 1) * 4;
const vertStart = new Uint32Array(bab, o, R + 1); o += (R + 1) * 4;
const xy = new Float32Array(bab, o, V * 2);

function inside(x, n, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], ni = ring[i + 1], xj = ring[j], nj = ring[j + 1];
    if ((ni > n) !== (nj > n) && x < ((xj - xi) * (n - ni)) / (nj - ni) + xi) c = !c;
  }
  return c;
}
const inArea = (x, n, a) => a.o.some((r) => inside(x, n, r)) && !a.i.some((r) => inside(x, n, r));
const bbox = (rings) => { let x0 = Infinity, x1 = -Infinity, n0 = Infinity, n1 = -Infinity; for (const r of rings) for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); n0 = Math.min(n0, r[k + 1]); n1 = Math.max(n1, r[k + 1]); } return { x0, x1, n0, n1 }; };
const gridHull = (() => { const c = [fromGrid(0, 0), fromGrid(W, 0), fromGrid(W, H), fromGrid(0, H)]; return { x0: Math.min(...c.map((p) => p.x)) - 50, x1: Math.max(...c.map((p) => p.x)) + 50, n0: Math.min(...c.map((p) => p.n)) - 50, n1: Math.max(...c.map((p) => p.n)) + 50 }; })();
const near = (b) => b.x1 > gridHull.x0 && b.x0 < gridHull.x1 && b.n1 > gridHull.n0 && b.n0 < gridHull.n1;

// ---------- Tiles ----------
const tiles = new Array(W * H).fill('grass');
const altC = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = centre(i, j); altC[idx(i, j)] = alt(c.x, c.n); }

const segre = osm.waterLines.filter((w) => w.c === 1 && /Segre/.test(osm.names[w.n] || ''));
const waterAreas = osm.areas.filter((a) => (a.k === 'water' || a.k === 'river') && near(bbox(a.o)))
  .filter((a) => { const b = bbox(a.o); return distToLines((b.x0 + b.x1) / 2, (b.n0 + b.n1) / 2, segre) < 90; });
function distToLines(x, n, lines) {
  let best = Infinity;
  for (const w of lines) for (let k = 2; k < w.p.length; k += 2) {
    const ax = w.p[k - 2], an = w.p[k - 1], bx = w.p[k], bn = w.p[k + 1];
    const dx = bx - ax, dn = bn - an, L = dx * dx + dn * dn || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (n - an) * dn) / L));
    best = Math.min(best, Math.hypot(x - ax - t * dx, n - an - t * dn));
  }
  return best;
}
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const c = centre(i, j);
  const d = distToLines(c.x, c.n, segre);
  if (d < 34 || (d < 70 && waterAreas.some((a) => inArea(c.x, c.n, a)))) tiles[idx(i, j)] = 'water';
}
// Drop isolated ponds: only the Segre counts as water for the game.
const components = (pred) => {
  const comp = new Int32Array(W * H).fill(-1), sizes = [];
  for (let s = 0; s < W * H; s++) {
    if (comp[s] >= 0 || !pred(s)) continue;
    const id = sizes.length, stack = [s]; comp[s] = id; let size = 0;
    while (stack.length) {
      const q = stack.pop(); size++;
      const qi = q % W, qj = (q - qi) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = qi + di, nj = qj + dj;
        if (!inGrid(ni, nj)) continue;
        const r = idx(ni, nj);
        if (comp[r] < 0 && pred(r)) { comp[r] = id; stack.push(r); }
      }
    }
    sizes.push(size);
  }
  return { comp, sizes };
};
{
  const { comp, sizes } = components((s) => tiles[s] === 'water');
  const big = sizes.indexOf(Math.max(...sizes));
  for (let s = 0; s < W * H; s++) if (tiles[s] === 'water' && comp[s] !== big) tiles[s] = 'grass';
}

// Board altitude: the level of the river plain; the game is flat at that height.
const landAlts = [...altC].filter((_, s) => tiles[s] !== 'water').sort((a, b) => a - b);
const BOARD = +landAlts[Math.floor(landAlts.length * 0.5)].toFixed(1);
// Hills: the turó de la Seu Vella and Gardeny (and the high scarps), not buildable in the game.
// A cell is hill when it stands above the mean ground around it (300 m); a hill must also have a real summit.
const PROM_R = 15, HILL_T = 11, SUMMIT_T = 24;
const prom = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  let sum = 0, cnt = 0;
  for (let dj = -PROM_R; dj <= PROM_R; dj += 3) for (let di = -PROM_R; di <= PROM_R; di += 3) {
    if (di * di + dj * dj > PROM_R * PROM_R) continue;
    const c = centre(i + di, j + dj); sum += alt(c.x, c.n); cnt++;
  }
  prom[idx(i, j)] = altC[idx(i, j)] - sum / cnt;
}
for (let s = 0; s < W * H; s++) if (tiles[s] !== 'water' && prom[s] > HILL_T) tiles[s] = 'hill';
{
  const { comp, sizes } = components((s) => tiles[s] === 'hill');
  const summit = new Set();
  for (let s = 0; s < W * H; s++) if (tiles[s] === 'hill' && prom[s] > SUMMIT_T) summit.add(comp[s]);
  for (let s = 0; s < W * H; s++) if (tiles[s] === 'hill' && (sizes[comp[s]] < 12 || !summit.has(comp[s]))) tiles[s] = 'grass';
  const holes = components((s) => tiles[s] !== 'hill');
  // Fill small pockets of flat ground surrounded by hill.
  const big = holes.sizes.indexOf(Math.max(...holes.sizes));
  for (let s = 0; s < W * H; s++) if (tiles[s] !== 'hill' && holes.comp[s] !== big && holes.sizes[holes.comp[s]] < 30 && tiles[s] !== 'water') tiles[s] = 'hill';
}
// Parks (real ones, big enough to read as a park at 20 m per cell).
const parks = osm.areas.filter((a) => a.k === 'park' && near(bbox(a.o)));
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const s = idx(i, j);
  if (tiles[s] !== 'grass') continue;
  const c = centre(i, j);
  if (parks.some((a) => inArea(c.x, c.n, a))) tiles[s] = 'park';
}

// ---------- Banks and districts ----------
const seuCell = { x: Math.floor(SEU_G.gx), y: Math.floor(SEU_G.gy) };
const bankA = components((s) => tiles[s] !== 'water');
const startComp = bankA.comp[idx(seuCell.x, seuCell.y)];
const bankOf = (s) => (bankA.comp[s] === startComp ? 'a' : 'b');

const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const ID_FIX = { centre_historic: 'centre_historic' };
const places = osm.labels.filter((l) => l.k === 'place' && l.r === 1).map((l) => ({ ...l, g: toGrid(l.x, l.n) }))
  .filter((l) => l.g.gx > -14 && l.g.gx < W + 14 && l.g.gy > -14 && l.g.gy < H + 14);
const districtOf = new Int32Array(W * H).fill(-1);
for (let s = 0; s < W * H; s++) {
  if (tiles[s] === 'water') continue;
  const i = s % W, j = (s - i) / W;
  let best = -1, bd = Infinity;
  places.forEach((p, k) => {
    const pc = { x: Math.min(W - 1, Math.max(0, Math.floor(p.g.gx))), y: Math.min(H - 1, Math.max(0, Math.floor(p.g.gy))) };
    const pb = tiles[idx(pc.x, pc.y)] === 'water' ? null : bankOf(idx(pc.x, pc.y));
    if (pb && pb !== bankOf(s)) return;
    const d = Math.hypot(i + 0.5 - p.g.gx, j + 0.5 - p.g.gy);
    if (d < bd) { bd = d; best = k; }
  });
  districtOf[s] = best;
}
const districts = places.map((p, k) => {
  const cells = [];
  for (let s = 0; s < W * H; s++) if (districtOf[s] === k) cells.push({ x: s % W, y: Math.floor(s / W) });
  const id = ID_FIX[slug(p.t)] ?? slug(p.t);
  return { id, name: p.t, bank: cells.length ? bankOf(idx(cells[0].x, cells[0].y)) : 'a', cells };
}).filter((d) => d.cells.length >= 20);

// ---------- Landmarks ----------
const footprint = (rings, pad = 0) => {
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const r of rings) for (let k = 0; k < r.length; k += 2) { const g = toGrid(r[k], r[k + 1]); i0 = Math.min(i0, g.gx); i1 = Math.max(i1, g.gx); j0 = Math.min(j0, g.gy); j1 = Math.max(j1, g.gy); }
  const x = Math.floor(i0) - pad, y = Math.floor(j0) - pad;
  return { cell: { x, y }, size: { width: Math.ceil(i1) + pad - x, height: Math.ceil(j1) + pad - y } };
};
const landmarks = [];
if (osm.seu.outline) landmarks.push({ id: 'seu_vella', name: 'Seu Vella', ...footprint(osm.seu.outline) });
const gardeny = osm.labels.find((l) => l.t === 'Castell de Gardeny');
if (gardeny) {
  const g = toGrid(gardeny.x, gardeny.n);
  if (g.gx > 2 && g.gx < W - 2 && g.gy > 2 && g.gy < H - 2) landmarks.push({ id: 'gardeny', name: 'Castell de Gardeny', cell: { x: Math.floor(g.gx) - 2, y: Math.floor(g.gy) - 1 }, size: { width: 4, height: 3 } });
}
for (const l of landmarks) for (let j = l.cell.y; j < l.cell.y + l.size.height; j++) for (let i = l.cell.x; i < l.cell.x + l.size.width; i++) if (inGrid(i, j) && tiles[idx(i, j)] !== 'water') tiles[idx(i, j)] = 'hill';

// ---------- River centre line ----------
const riverPath = [];
{
  // Order the Segre ways into one line by chaining shared ends, then keep the part over the grid.
  const segs = segre.map((w) => { const pts = []; for (let k = 0; k < w.p.length; k += 2) pts.push({ x: w.p[k], n: w.p[k + 1] }); return pts; });
  let line = segs.shift();
  while (segs.length) {
    const end = line.at(-1), start = line[0];
    let k = segs.findIndex((s) => Math.hypot(s[0].x - end.x, s[0].n - end.n) < 1);
    if (k >= 0) { line = line.concat(segs.splice(k, 1)[0].slice(1)); continue; }
    k = segs.findIndex((s) => Math.hypot(s.at(-1).x - start.x, s.at(-1).n - start.n) < 1);
    if (k >= 0) { line = segs.splice(k, 1)[0].concat(line.slice(1)); continue; }
    break;
  }
  const g = line.map((p) => toGrid(p.x, p.n)).filter((p) => p.gx > -6 && p.gx < W + 6 && p.gy > -6 && p.gy < H + 6);
  // Resample every 2 cells and smooth.
  let acc = 0;
  for (let k = 0; k < g.length; k++) {
    if (k > 0) acc += Math.hypot(g[k].gx - g[k - 1].gx, g[k].gy - g[k - 1].gy);
    if (k === 0 || acc >= 2 || k === g.length - 1) { riverPath.push({ x: +(g[k].gx - 0.5).toFixed(3), y: +(g[k].gy - 0.5).toFixed(3) }); acc = 0; }
  }
}

// ---------- Real buildings rasterised to cells ----------
const cover = new Float32Array(W * H), bFloors = new Uint8Array(W * H), bUse = new Uint8Array(W * H);
{
  const SUB = [0.2, 0.5, 0.8];
  for (let p = 0; p < P; p++) {
    const r0 = ringStart[p], s0 = vertStart[r0], e0 = vertStart[r0 + 1];
    const ring = Array.from(xy.subarray(s0 * 2, e0 * 2));
    const holes = [];
    for (let r = r0 + 1; r < ringStart[p + 1]; r++) holes.push(Array.from(xy.subarray(vertStart[r] * 2, vertStart[r + 1] * 2)));
    let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
    for (let k = 0; k < ring.length; k += 2) { const g = toGrid(ring[k], ring[k + 1]); i0 = Math.min(i0, g.gx); i1 = Math.max(i1, g.gx); j0 = Math.min(j0, g.gy); j1 = Math.max(j1, g.gy); }
    if (i1 < 0 || j1 < 0 || i0 > W || j0 > H) continue;
    for (let j = Math.max(0, Math.floor(j0)); j <= Math.min(H - 1, Math.floor(j1)); j++) for (let i = Math.max(0, Math.floor(i0)); i <= Math.min(W - 1, Math.floor(i1)); i++) {
      let hit = 0;
      for (const a of SUB) for (const b of SUB) { const c = fromGrid(i + a, j + b); if (inside(c.x, c.n, ring) && !holes.some((h) => inside(c.x, c.n, h))) hit++; }
      if (!hit) continue;
      const s = idx(i, j);
      cover[s] = Math.min(1, cover[s] + hit / 9);
      if (floors[p] > bFloors[s]) bFloors[s] = floors[p];
      if (!bUse[s] || hit >= 5) bUse[s] = use[p];
    }
  }
}

// ---------- Real streets rasterised to cells ----------
const TYPE_RANK = { vianants: 1, carrer: 2, avinguda: 3 };
function rasterRoads(filter) {
  const out = new Map();
  const put = (i, j, type, bridge) => {
    if (!inGrid(i, j)) return;
    const s = idx(i, j);
    if (tiles[s] === 'hill') return;
    if (tiles[s] === 'water' && !bridge) return;
    const k = `${i},${j}`, have = out.get(k);
    if (!have || TYPE_RANK[type] > TYPE_RANK[have.type]) out.set(k, { i, j, type, bridge: tiles[s] === 'water', w: (have?.w ?? 0) + 1 });
    else have.w++;
  };
  for (const r of osm.roads) {
    if (!filter(r)) continue;
    const type = r.c <= 3 ? 'avinguda' : r.c === 7 ? 'vianants' : 'carrer';
    let prev = null;
    for (let k = 2; k < r.p.length; k += 2) {
      const a = toGrid(r.p[k - 2], r.p[k - 1]), b = toGrid(r.p[k], r.p[k + 1]);
      const L = Math.hypot(b.gx - a.gx, b.gy - a.gy), steps = Math.max(1, Math.ceil(L / 0.2));
      for (let t = 0; t <= steps; t++) {
        const gx = a.gx + ((b.gx - a.gx) * t) / steps, gy = a.gy + ((b.gy - a.gy) * t) / steps;
        const cur = { i: Math.floor(gx), j: Math.floor(gy) };
        if (prev && cur.i !== prev.i && cur.j !== prev.j) {
          // Keep 4-connectivity: step through the neighbour whose centre is closer to the line.
          const d1 = Math.hypot(cur.i + 0.5 - gx, prev.j + 0.5 - gy), d2 = Math.hypot(prev.i + 0.5 - gx, cur.j + 0.5 - gy);
          if (d1 < d2) put(cur.i, prev.j, type, r.b); else put(prev.i, cur.j, type, r.b);
        }
        put(cur.i, cur.j, type, r.b);
        prev = cur;
      }
    }
  }
  return thin(out);
}
// Remove road cells that close a 2×2 block, lightest first, while the network stays connected around them.
function thin(cells) {
  const has = (i, j) => cells.has(`${i},${j}`);
  const inBlock = (i, j) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => has(i + a, j + b) && has(i + a + 1, j + b) && has(i + a, j + b + 1) && has(i + a + 1, j + b + 1));
  const simple = (i, j) => {
    // The road neighbours (8-neighbourhood) must stay 4-connected without this cell.
    const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].filter(([a, b]) => has(i + a, j + b));
    const orth = ring.filter(([a, b]) => a === 0 || b === 0);
    if (orth.length <= 1) return orth.length === 1 && false;
    const set = new Set(ring.map(([a, b]) => `${a},${b}`)), seen = new Set([`${orth[0][0]},${orth[0][1]}`]), st = [orth[0]];
    while (st.length) { const [a, b] = st.pop(); for (const [c, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${a + c},${b + d}`; if (set.has(k) && !seen.has(k)) { seen.add(k); st.push([a + c, b + d]); } } }
    return orth.every(([a, b]) => seen.has(`${a},${b}`));
  };
  let changed = true;
  while (changed) {
    changed = false;
    const list = [...cells.values()].sort((a, b) => a.w - b.w || TYPE_RANK[a.type] - TYPE_RANK[b.type]);
    for (const c of list) if (inBlock(c.i, c.j) && simple(c.i, c.j)) { cells.delete(`${c.i},${c.j}`); changed = true; }
  }
  return cells;
}
const isStreet = (r) => r.c >= 1 && r.c <= 7 && !r.t;

// ---------- Initial village: the real streets around Carrer Major and la Paeria ----------
const VILLAGE = toGrid(150, -250); // between Plaça Sant Joan and la Paeria
const vRoads = rasterRoads((r) => isStreet(r) && r.c >= 2);
const village = new Map();
{
  // Take the streets within reach of the centre, growing outwards until ~90 cells.
  const cand = [...vRoads.values()].filter((c) => !c.bridge).map((c) => ({ ...c, d: Math.hypot(c.i + 0.5 - VILLAGE.gx, c.j + 0.5 - VILLAGE.gy) })).sort((a, b) => a.d - b.d);
  const key = (c) => `${c.i},${c.j}`;
  const set = new Map(cand.filter((c) => c.d < 16).map((c) => [key(c), c]));
  // Keep the connected network that holds the cell nearest to the centre.
  const startKey = key(cand[0]), keep = new Set([startKey]), stack = [cand[0]];
  while (stack.length) {
    const c = stack.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${c.i + di},${c.j + dj}`;
      if (set.has(k) && !keep.has(k)) { keep.add(k); stack.push(set.get(k)); }
    }
  }
  const ordered = [...keep].map((k) => set.get(k)).sort((a, b) => a.d - b.d).slice(0, 95);
  // Re-check connectivity after the cut.
  const okSet = new Set(ordered.map(key)), conn = new Set([startKey]), st = [cand[0]];
  while (st.length) { const c = st.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${c.i + di},${c.j + dj}`; if (okSet.has(k) && !conn.has(k)) { conn.add(k); st.push(set.get(k)); } } }
  for (const k of conn) village.set(k, set.get(k));
}
const initialRoads = [...village.values()].map((c) => ({ cell: { x: c.i, y: c.j }, type: c.type === 'avinguda' ? 'carrer' : c.type, bikeLane: false }));
const roadKeys = new Set(village.keys());
const adjRoad = (i, j, keys) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([di, dj]) => keys.has(`${i + di},${j + dj}`));
const free = (i, j) => inGrid(i, j) && (tiles[idx(i, j)] === 'grass') && !roadKeys.has(`${i},${j}`);

// ~20 houses where real buildings stand, the nearest to the centre, plus the bar.
const homes = [];
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  if (!free(i, j) || !adjRoad(i, j, roadKeys) || cover[idx(i, j)] < 0.3) continue;
  homes.push({ i, j, d: Math.hypot(i + 0.5 - VILLAGE.gx, j + 0.5 - VILLAGE.gy) });
}
homes.sort((a, b) => a.d - b.d);
const chosen = homes.slice(0, 21);
const initialBuildings = chosen.map((c, k) => k === 4
  ? { uid: 'bar-jordi', cell: { x: c.i, y: c.j }, zone: 'commercial', density: 1, residents: 2, jobs: 3, occupancy: 1, satisfaction: 60 }
  : { uid: `home-${c.i}-${c.j}`, cell: { x: c.i, y: c.j }, zone: 'residential', density: 1, residents: k % 3 === 2 ? 2 : 3, jobs: 0, occupancy: 1, satisfaction: 60 });
for (const b of initialBuildings) tiles[idx(b.cell.x, b.cell.y)] = 'building';
for (const r of initialRoads) tiles[idx(r.cell.x, r.cell.y)] = 'road';
const taken = new Set(initialBuildings.map((b) => `${b.cell.x},${b.cell.y}`));

// Street furniture on the free cells next to the streets: the village square.
const initialItems = [];
{
  const spots = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!free(i, j) || taken.has(`${i},${j}`) || !adjRoad(i, j, roadKeys)) continue;
    spots.push({ i, j, d: Math.hypot(i + 0.5 - VILLAGE.gx, j + 0.5 - VILLAGE.gy) });
  }
  spots.sort((a, b) => a.d - b.d);
  const kinds = ['tree', 'bench', 'tree', 'streetlight', 'tree', 'backrest_bench', 'tree', 'streetlight', 'bin', 'tree', 'bench', 'tree', 'streetlight', 'tree', 'tree', 'streetlight', 'tree', 'streetlight'];
  spots.slice(0, kinds.length).forEach((s, k) => initialItems.push({ uid: `initial-${k}`, itemId: kinds[k], cell: { x: s.i, y: s.j } }));
}

// ---------- Remap of the cells used by the configs (protagonists, conflicts, festivals) ----------
// An affine map takes the classic map's reference points to their real places; then each cell snaps to a valid one.
const classic = JSON.parse(fs.readFileSync(path.join(CFG, 'map.json'), 'utf8'));
const vc = initialBuildings.reduce((a, b) => ({ x: a.x + b.cell.x / initialBuildings.length, y: a.y + b.cell.y / initialBuildings.length }), { x: 0, y: 0 });
const cappont = places.find((p) => p.t === 'Cappont');
const refs = [
  [{ x: 15.5, y: 12 }, { x: SEU_G.gx, y: SEU_G.gy }],
  [{ x: 13.5, y: 23 }, vc],
  [{ x: 58, y: 33 }, cappont ? { x: cappont.g.gx, y: cappont.g.gy } : { x: 70, y: 70 }],
];
const affine = (() => {
  // Solve [x' y'] = A [x y 1] from three points.
  const [a, b, c] = refs;
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const M = [[a[0].x, a[0].y, 1], [b[0].x, b[0].y, 1], [c[0].x, c[0].y, 1]];
  const D = det(M);
  const solve = (vals) => [0, 1, 2].map((col) => det(M.map((row, r) => row.map((v, k) => (k === col ? vals[r] : v)))) / D);
  const px = solve([a[1].x, b[1].x, c[1].x]), py = solve([a[1].y, b[1].y, c[1].y]);
  return (p) => ({ x: px[0] * p.x + px[1] * p.y + px[2], y: py[0] * p.x + py[1] * p.y + py[2] });
})();
const classicBuildings = new Set(classic.initialBuildings.map((b) => `${b.cell.x},${b.cell.y}`));
const usedHomes = new Set();
function remapCell(cell) {
  const target = affine(cell);
  const wasBuilding = classicBuildings.has(`${cell.x},${cell.y}`);
  const classicBank = (() => { const s = cell.y * classic.width + cell.x; const d = classic.districts.find((dd) => dd.cells.some((c) => c.x === cell.x && c.y === cell.y)); return d?.bank ?? (s >= 0 ? 'a' : 'a'); })();
  let best = null, bd = Infinity;
  if (wasBuilding) {
    for (const b of initialBuildings) {
      const k = `${b.cell.x},${b.cell.y}`;
      const d = Math.hypot(b.cell.x - target.x, b.cell.y - target.y) + (usedHomes.has(k) ? 3 : 0);
      if (d < bd) { bd = d; best = b.cell; }
    }
    usedHomes.add(`${best.x},${best.y}`);
    return best;
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const s = idx(i, j);
    if (tiles[s] !== 'grass' || taken.has(`${i},${j}`) || bankOf(s) !== classicBank) continue;
    const d = Math.hypot(i - target.x, j - target.y);
    if (d < bd) { bd = d; best = { x: i, y: j }; }
  }
  return best;
}
const remap = {};
const collect = (v) => {
  if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === 'object') {
    if (Number.isInteger(v.x) && Number.isInteger(v.y) && Object.keys(v).length === 2) { const k = `${v.x},${v.y}`; if (!remap[k]) remap[k] = remapCell(v); }
    else Object.values(v).forEach(collect);
  }
};
for (const f of ['protagonists.json', 'scripted-conflicts.json', 'events.json']) collect(JSON.parse(fs.readFileSync(path.join(CFG, f), 'utf8')));

// ---------- Write the map ----------
const camera = { target: [Math.round((vc.x + SEU_G.gx) / 2), Math.round((vc.y + SEU_G.gy) / 2) + 4], zoom: 1.1 };
const real = {
  origin: [+O.x.toFixed(2), +O.n.toFixed(2)], ex: [ex.x, ex.n], ey: [ey.x, ey.n], cell: S, board: BOARD, vscale: VS,
  village: [+VILLAGE.gx.toFixed(2), +VILLAGE.gy.toFixed(2)],
};
const mapReal = { camera, width: W, height: H, tiles, initialRoads, initialBuildings, initialItems, landmarks, districts, riverPath, real, remap };
fs.writeFileSync(path.join(CFG, 'map-real.json'), JSON.stringify(mapReal));

// ---------- "Lleida sencera": every street and building snapped to the grid ----------
const all = rasterRoads(isStreet);
const allKeys = new Set(all.keys());
const cityRoads = [...all.values()].map((c) => [c.i, c.j, c.type === 'avinguda' ? 2 : c.type === 'vianants' ? 0 : 1, c.bridge ? 1 : 0]);
const cityBuildings = [];
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const s = idx(i, j);
  if (allKeys.has(`${i},${j}`) || cover[s] < 0.35 || !(tiles[s] === 'grass' || tiles[s] === 'park' || tiles[s] === 'building' || tiles[s] === 'road')) continue;
  if (!adjRoad(i, j, allKeys)) continue;
  const u = bUse[s];
  const zone = u === 4 || u === 5 || u === 6 ? 1 : u === 2 || u === 3 ? 2 : 0; // 0 residential, 1 commercial, 2 work
  const f = bFloors[s] || 1;
  const density = f <= 2 ? 1 : f <= 5 ? 2 : 3;
  cityBuildings.push([i, j, zone, density]);
}
fs.writeFileSync(path.join(CFG, 'map-real-city.json'), JSON.stringify({ roads: cityRoads, buildings: cityBuildings }));

// ---------- Report ----------
const count = {}; tiles.forEach((t) => (count[t] = (count[t] || 0) + 1));
console.log('board altitude', BOARD, 'tiles', count);
console.log('districts', districts.map((d) => `${d.name}(${d.bank}):${d.cells.length}`).join(', '));
console.log('landmarks', JSON.stringify(landmarks));
console.log('village roads', initialRoads.length, 'buildings', initialBuildings.length, 'items', initialItems.length, 'remapped cells', Object.keys(remap).length);
console.log('Lleida sencera: roads', cityRoads.length, 'buildings', cityBuildings.length);
if (process.argv.includes('--ascii')) {
  const ch = { grass: '.', water: '~', hill: '^', park: '"', road: '#', building: 'H' };
  for (let j = 0; j < H; j++) { let line = ''; for (let i = 0; i < W; i++) line += ch[tiles[idx(i, j)]]; console.log(line); }
}
