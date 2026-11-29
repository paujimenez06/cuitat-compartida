// Build the terrain heightmap (10 m grid in local UTM metres) from IGN MDT05 GeoTIFF tiles (EPSG:4258).
// Usage: node build-terrain.mjs <dem-tiles-dir> <out-dir>
import fs from 'node:fs';
import path from 'node:path';
import { readTiff } from './tiff.mjs';
import { fromUTM } from './geo.mjs';
import { WORLD } from './world.mjs';

const [dir, out] = process.argv.slice(2);
const tiles = fs.readdirSync(dir).filter(f => f.endsWith('.tif')).map(f => {
  const t = readTiff(path.join(dir, f));
  return { ...t, lon0: t.tie[3], lat0: t.tie[4], dlon: t.scale[0], dlat: t.scale[1] };
});
console.log('tiles', tiles.length, tiles[0].W, tiles[0].H, tiles[0].tags);
function sampleLL(lat, lon) {
  for (const t of tiles) {
    // Pixel-is-area: value at pixel centre.
    const fx = (lon - t.lon0) / t.dlon - 0.5, fy = (t.lat0 - lat) / t.dlat - 0.5;
    if (fx < 0 || fy < 0 || fx > t.W - 1 || fy > t.H - 1) continue;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, t.W - 1), y1 = Math.min(y0 + 1, t.H - 1), ax = fx - x0, ay = fy - y0;
    const d = t.data, W = t.W;
    const v = [d[y0 * W + x0], d[y0 * W + x1], d[y1 * W + x0], d[y1 * W + x1]];
    if (v.some(q => q < -100 || q > 5000)) continue;
    return (v[0] * (1 - ax) + v[1] * ax) * (1 - ay) + (v[2] * (1 - ax) + v[3] * ax) * ay;
  }
  return NaN;
}
const { x0, x1, n0, n1, step, E0, N0 } = WORLD;
const NX = Math.round((x1 - x0) / step) + 1, NZ = Math.round((n1 - n0) / step) + 1;
// Supersample 2x2 inside each cell to average out the 1 m integer quantisation of the source.
let h = new Float32Array(NX * NZ), miss = 0;
for (let j = 0; j < NZ; j++) {
  const n = n1 - j * step; // row 0 = north
  for (let i = 0; i < NX; i++) {
    const x = x0 + i * step;
    let s = 0, c = 0;
    for (const [ox, oz] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
      const [lat, lon] = fromUTM(E0 + x + ox, N0 + n + oz);
      const v = sampleLL(lat, lon); if (!Number.isNaN(v)) { s += v; c++; }
    }
    if (c) h[j * NX + i] = s / c; else { h[j * NX + i] = NaN; miss++; }
  }
}
// Fill gaps with neighbours, then a light 3x3 blur to remove terracing.
for (let k = 0; k < NX * NZ; k++) if (Number.isNaN(h[k])) h[k] = h[k - 1] || h[k - NX] || 150;
const b = new Float32Array(h.length);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  let s = 0, w = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue;
    const ww = (di ? 1 : 2) * (dj ? 1 : 2); s += h[jj * NX + ii] * ww; w += ww;
  }
  b[j * NX + i] = s / w;
}
let mn = 1e9, mx = -1e9; for (const v of b) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
// File: int32 NX, int32 NZ, float32 x0, n1 (north edge), step, minH; then uint16 (h - minH) * 50 (2 cm steps).
const hdr = Buffer.alloc(24); hdr.writeInt32LE(NX, 0); hdr.writeInt32LE(NZ, 4); hdr.writeFloatLE(x0, 8); hdr.writeFloatLE(n1, 12); hdr.writeFloatLE(step, 16); hdr.writeFloatLE(mn, 20);
const q = Buffer.alloc(NX * NZ * 2); for (let k = 0; k < b.length; k++) q.writeUInt16LE(Math.round((b[k] - mn) * 50), k * 2);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'terrain.bin'), Buffer.concat([hdr, q]));
console.log('terrain', NX, NZ, 'missing', miss, 'min', mn.toFixed(1), 'max', mx.toFixed(1));
