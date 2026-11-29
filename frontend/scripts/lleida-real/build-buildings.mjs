// Build buildings.bin from the Catastro INSPIRE Buildings dataset of Lleida (EPSG:25831, already UTM 31N).
// Every BuildingPart has its real number of floors above ground. Usage: node build-buildings.mjs <catastro-dir> <out-dir>
import fs from 'node:fs';
import path from 'node:path';
import { WORLD } from './world.mjs';

const [dir, out] = process.argv.slice(2);
const files = fs.readdirSync(dir);
const read = suffix => fs.readFileSync(path.join(dir, files.find(f => f.endsWith(suffix))), 'utf8');
const USE = { '1_residential': 1, '2_agriculture': 2, '3_industrial': 3, '4_1_office': 4, '4_2_retail': 5, '4_3_publicServices': 6 };

const useByRef = new Map(), yearByRef = new Map();
for (const m of read('.building.gml').split('<bu-ext2d:Building ').slice(1)) {
  const ref = /gml:id="ES\.SDGC\.BU\.([^"]+)"/.exec(m)?.[1];
  const use = /<bu-ext2d:currentUse>([^<]+)/.exec(m)?.[1];
  const year = /<bu-core2d:beginning>(\d{4})/.exec(m)?.[1];
  if (ref) { useByRef.set(ref, USE[use] || 0); if (year) yearByRef.set(ref, +year); }
}
const parts = [];
let skipped = 0;
for (const m of read('.buildingpart.gml').split('<bu-ext2d:BuildingPart ').slice(1)) {
  const id = /gml:id="ES\.SDGC\.BU\.([^"]+)"/.exec(m)[1];
  const ref = id.split('_')[0];
  const floors = +(/<bu-ext2d:numberOfFloorsAboveGround>(\d+)/.exec(m)?.[1] ?? 0);
  if (!floors) { skipped++; continue; }
  const rings = [];
  for (const r of m.matchAll(/<gml:posList[^>]*>([^<]+)<\/gml:posList>/g)) {
    const v = r[1].trim().split(/\s+/).map(Number);
    const pts = [];
    for (let k = 0; k + 1 < v.length; k += 2) pts.push([v[k] - WORLD.E0, v[k + 1] - WORLD.N0]);
    if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
    if (pts.length >= 3) rings.push(pts);
  }
  if (!rings.length) continue;
  const [cx, cn] = rings[0][0];
  if (cx < WORLD.x0 || cx > WORLD.x1 || cn < WORLD.n0 || cn > WORLD.n1) { skipped++; continue; }
  parts.push({ floors: Math.min(floors, 40), use: useByRef.get(ref) || 0, year: yearByRef.get(ref) || 0, rings });
}
// Sort spatially so the viewer can chunk cheaply.
parts.sort((a, b) => a.rings[0][0][1] - b.rings[0][0][1]);
const P = parts.length, R = parts.reduce((s, p) => s + p.rings.length, 0), V = parts.reduce((s, p) => s + p.rings.reduce((t, r) => t + r.length, 0), 0);
// Layout: u32 P,R,V | u8 floors[P] | u8 use[P] | u16 year[P] | u32 ringStart[P+1] | u32 vertStart[R+1] | f32 xy[2V]
const buf = Buffer.alloc(12 + P * 4 + (P + 1) * 4 + (R + 1) * 4 + V * 8 + 8);
let o = 0;
const w32 = v => { buf.writeUInt32LE(v, o); o += 4; };
w32(P); w32(R); w32(V);
for (const p of parts) buf[o++] = p.floors;
for (const p of parts) buf[o++] = p.use;
for (const p of parts) { buf.writeUInt16LE(p.year, o); o += 2; }
o = Math.ceil(o / 4) * 4;
let ri = 0; for (const p of parts) { w32(ri); ri += p.rings.length; } w32(ri);
let vi = 0; for (const p of parts) for (const r of p.rings) { w32(vi); vi += r.length; } w32(vi);
for (const p of parts) for (const r of p.rings) for (const [x, n] of r) { buf.writeFloatLE(x, o); buf.writeFloatLE(n, o + 4); o += 8; }
fs.writeFileSync(path.join(out, 'buildings.bin'), buf.subarray(0, o));
const hist = {}; for (const p of parts) hist[p.floors] = (hist[p.floors] || 0) + 1;
console.log('parts', P, 'rings', R, 'verts', V, 'skipped', skipped, 'bytes', o);
console.log('floors histogram', JSON.stringify(hist));
