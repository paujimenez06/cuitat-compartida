// Convert Overpass JSON dumps (roads, areas, pois, seu) into osm.json for the viewer.
// Coordinates are local metres (see world.mjs) rounded to 0.1 m and stored as flat [x, n, x, n, ...] arrays.
// Usage: node build-osm.mjs <raw-dir> <out-dir>
import fs from 'node:fs';
import path from 'node:path';
import { toUTM } from './geo.mjs';
import { WORLD } from './world.mjs';

const [raw, out] = process.argv.slice(2);
const load = n => JSON.parse(fs.readFileSync(path.join(raw, `osm_${n}.json`), 'utf8')).elements;
const P = ({ lat, lon }) => { const [e, n] = toUTM(lat, lon); return [Math.round((e - WORLD.E0) * 10) / 10, Math.round((n - WORLD.N0) * 10) / 10]; };
const flat = pts => pts.flat();
const names = [], nameIdx = new Map();
const nm = s => { if (!s) return -1; if (!nameIdx.has(s)) { nameIdx.set(s, names.length); names.push(s); } return nameIdx.get(s); };

// ---------- Roads and rail ----------
// class codes: 0 motorway, 1 trunk, 2 primary, 3 secondary, 4 tertiary, 5 link, 6 residential, 7 pedestrian,
// 8 service, 9 track, 10 footway/path, 11 cycleway, 12 rail, 13 platform
const ROAD = { motorway: [0, 11], trunk: [1, 10], primary: [2, 12], secondary: [3, 10], tertiary: [4, 8.5],
  motorway_link: [5, 6], trunk_link: [5, 6], primary_link: [5, 6.5], secondary_link: [5, 6], tertiary_link: [5, 6],
  unclassified: [6, 6], residential: [6, 7], living_street: [7, 6], pedestrian: [7, 7], service: [8, 4.5], raceway: [8, 6],
  track: [9, 3.2], footway: [10, 2.2], path: [10, 1.6], cycleway: [11, 2.4], steps: [10, 2.5] };
const roads = [];
for (const e of load('roads')) {
  const t = e.tags || {};
  if (!e.geometry || e.geometry.length < 2) continue;
  let cls, w;
  if (t.highway && ROAD[t.highway]) [cls, w] = ROAD[t.highway];
  else if (t.railway === 'rail' || t.railway === 'light_rail') { cls = 12; w = 3.8; }
  else if (t.railway === 'platform') { cls = 13; w = 4; }
  else continue;
  if (t.area === 'yes') continue; // pedestrian areas are drawn as plazas
  if (t.indoor === 'yes') continue;
  const lanes = +t.lanes;
  if (lanes && cls <= 6) w = Math.max(w, lanes * 3.3 + (cls <= 1 ? 3 : 1));
  if (+t.width > 0 && +t.width < 60) w = +t.width;
  if ((cls >= 2 && cls <= 6) && t.oneway === 'yes' && !lanes) w *= 0.75;
  const tunnel = t.tunnel === 'yes' || t.tunnel === 'building_passage' || t.covered === 'yes' ? 1 : 0;
  const bridge = t.bridge && t.bridge !== 'no' ? 1 : 0;
  roads.push({ c: cls, w: +w.toFixed(1), n: nm(t.name || ''), r: t.ref ? nm(t.ref) : -1, b: bridge, t: tunnel, l: +t.layer || 0, p: flat(e.geometry.map(P)) });
}

// ---------- Areas (ways + multipolygon relations), water lines, walls ----------
const WATERWAY = { river: 30, canal: 9, stream: 3, ditch: 1.8, drain: 1.5 };
const waterLines = [];
const walls = [];
function areaClass(t) {
  if (t.water || t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin') return t.water === 'river' || t.waterway === 'riverbank' ? 'river' : 'water';
  if (t.leisure === 'swimming_pool') return 'pool';
  if (t.leisure === 'pitch' || t.leisure === 'track' || t.leisure === 'stadium') return 'pitch';
  if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'dog_park' || t.landuse === 'village_green' || t.leisure === 'playground') return 'park';
  if (t.leisure === 'golf_course') return 'golf';
  if (t.leisure === 'sports_centre' || t.landuse === 'recreation_ground') return 'sport';
  if (t.landuse === 'grass' || t.natural === 'grassland' || t.landuse === 'meadow' || t.landuse === 'greenfield' || t.landuse === 'traffic_island') return 'grass';
  if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
  if (t.natural === 'scrub' || t.natural === 'heath') return 'scrub';
  if (t.natural === 'wetland') return 'wetland';
  if (t.natural === 'bare_rock' || t.landuse === 'quarry') return 'rock';
  if (t.landuse === 'orchard' || t.landuse === 'vineyard') return 'orchard';
  if (t.landuse === 'farmland' || t.landuse === 'allotments') return 'farmland';
  if (t.landuse === 'farmyard') return 'farmyard';
  if (t.landuse === 'residential') return 'residential';
  if (t.landuse === 'industrial' || t.landuse === 'depot') return 'industrial';
  if (t.landuse === 'commercial' || t.landuse === 'retail') return 'commercial';
  if (t.landuse === 'railway') return 'railway';
  if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') return 'cemetery';
  if (t.landuse === 'construction' || t.landuse === 'brownfield') return 'construction';
  if (t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey') return 'parking';
  if (t.amenity === 'school' || t.amenity === 'university' || t.amenity === 'college' || t.amenity === 'hospital' || t.landuse === 'education' || t.landuse === 'religious') return 'institutional';
  if (t.place === 'square' || t['area:highway'] || (t.highway === 'pedestrian' && t.area === 'yes')) return 'plaza';
  if (t.man_made === 'bridge') return 'bridge';
  return null;
}
function assemble(members) {
  // Join member ways into closed rings by matching endpoints.
  const segs = members.filter(m => m.geometry && m.geometry.length > 1).map(m => m.geometry.map(P));
  const rings = [];
  const key = p => p[0] + ',' + p[1];
  while (segs.length) {
    let ring = segs.pop();
    let guard = 0;
    while (key(ring[0]) !== key(ring.at(-1)) && guard++ < 5000) {
      const end = key(ring.at(-1));
      const i = segs.findIndex(s => key(s[0]) === end || key(s.at(-1)) === end);
      if (i < 0) break;
      const s = segs.splice(i, 1)[0];
      ring = ring.concat(key(s[0]) === end ? s.slice(1) : s.reverse().slice(1));
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}
const areas = [];
const closeRing = r => (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) ? r.slice(0, -1) : r;
// Rings entirely outside the model are dropped (e.g. the whole-river Segre polygon reaches the Pyrenees).
const inWorld = r => { let x0 = Infinity, x1 = -Infinity, n0 = Infinity, n1 = -Infinity; for (const [x, n] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n); } return x1 > WORLD.x0 && x0 < WORLD.x1 && n1 > WORLD.n0 && n0 < WORLD.n1; };
const pushArea = (cls, outer, inner, t) => {
  outer = outer.filter(inWorld); inner = inner.filter(inWorld);
  if (outer.length) areas.push({ k: cls, o: outer.map(r => flat(closeRing(r))), i: inner.map(r => flat(closeRing(r))), n: nm(t.name || '') });
};
// Relations come from a separate dump (osm_arearels.json, `out geom`) when present: it carries member geometry.
const hasRels = fs.existsSync(path.join(raw, 'osm_arearels.json'));
const areaElements = hasRels ? [...load('areas').filter((e) => e.type !== 'relation'), ...load('arearels')] : load('areas');
for (const e of areaElements) {
  const t = e.tags || {};
  if (e.type === 'way') {
    if (!e.geometry) continue;
    if (t.waterway && WATERWAY[t.waterway] !== undefined) {
      const w = +t.width || WATERWAY[t.waterway];
      waterLines.push({ w, n: nm(t.name || ''), t: t.tunnel === 'yes' || t.tunnel === 'culvert' ? 1 : 0, c: t.waterway === 'river' ? 1 : 0, p: flat(e.geometry.map(P)) });
      continue;
    }
    if (t.barrier === 'city_wall' || t.barrier === 'retaining_wall') {
      walls.push({ h: +t.height || (t.barrier === 'city_wall' ? 9 : 3), k: t.barrier === 'city_wall' ? 1 : 0, p: flat(e.geometry.map(P)) });
      if (t.area !== 'yes') continue;
    }
    const g = e.geometry;
    const closed = g.length > 3 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon;
    const cls = areaClass(t);
    if (cls && closed) pushArea(cls, [g.map(P)], [], t);
  } else if (e.type === 'relation' && e.members) {
    const cls = areaClass(t);
    if (!cls) {
      if (t.waterway && WATERWAY[t.waterway]) for (const m of e.members) if (m.type === 'way' && m.geometry && (m.role === 'main_stream' || m.role === '' || m.role === 'side_stream'))
        waterLines.push({ w: +t.width || WATERWAY[t.waterway], n: nm(t.name || ''), t: 0, c: t.waterway === 'river' ? 1 : 0, p: flat(m.geometry.map(P)) });
      continue;
    }
    const outer = assemble(e.members.filter(m => m.role === 'outer' || m.role === ''));
    const inner = assemble(e.members.filter(m => m.role === 'inner'));
    if (outer.length) pushArea(cls, outer, inner, t);
  }
}

// ---------- Labels ----------
const labels = [];
const seen = new Set();
const rankOf = t => {
  if (t.place === 'city') return 0;
  if (t.place === 'suburb' || t.place === 'quarter' || t.place === 'neighbourhood' || t.place === 'village' || t.place === 'town') return 1;
  if (t.landuse === 'industrial') return 2;
  if (t.wikidata && (t.historic || t.amenity || t.tourism || t.building || t.leisure || t.railway)) return 3;
  if (t.historic || t.tourism === 'museum' || t.amenity === 'townhall' || t.amenity === 'theatre' || t.railway === 'station' || t.amenity === 'hospital' || t.amenity === 'university' || t.leisure === 'stadium') return 4;
  if (t.leisure === 'park') return 5;
  if (t.place === 'hamlet' || t.place === 'locality') return 6;
  return -1;
};
for (const e of load('pois')) {
  const t = e.tags || {};
  const name = t['name:ca'] || t.name;
  const rank = rankOf(t);
  if (!name || rank < 0) continue;
  if (t.place === 'isolated_dwelling' || t.place === 'city_block') continue;
  if (t.historic && !t.wikidata && !t.name) continue;
  const ll = e.type === 'node' ? e : e.center;
  if (!ll) continue;
  const k = name + rank;
  if (seen.has(k)) continue; seen.add(k);
  const [x, n] = P(ll);
  if (x < WORLD.x0 || x > WORLD.x1 || n < WORLD.n0 || n > WORLD.n1) continue;
  const kind = t.place ? 'place' : t.landuse === 'industrial' ? 'industrial' : t.leisure === 'park' ? 'park' : 'poi';
  labels.push({ t: name, r: rank, k: kind, x, n });
}

// ---------- Seu Vella hill detail (raw geometry for the hand-made model) ----------
const seu = { ways: [] };
for (const e of load('seu')) {
  const t = e.tags || {};
  if (e.type === 'relation' && e.id === 4008211) { if (e.members) seu.outline = assemble(e.members.filter(m => m.role !== 'inner')).map(r => flat(closeRing(r))); }
  else if (e.type === 'way' && !e.tags && e.geometry) seu.outline = [flat(closeRing(e.geometry.map(P)))]; // member way of the Seu Vella relation
  else if (e.type === 'way' && e.geometry && (t['building:part'] || t.building || t.barrier || t.historic || t.highway || t.leisure))
    seu.ways.push({ id: e.id, tags: t, p: flat(e.geometry.map(P)) });
}

const data = { names, roads, waterLines, walls, areas, labels, seu };
fs.writeFileSync(path.join(out, 'osm.json'), JSON.stringify(data));
const cnt = {}; for (const a of areas) cnt[a.k] = (cnt[a.k] || 0) + 1;
console.log('roads', roads.length, 'water lines', waterLines.length, 'walls', walls.length, 'areas', areas.length, 'labels', labels.length, 'names', names.length);
console.log(JSON.stringify(cnt));
console.log('bytes', fs.statSync(path.join(out, 'osm.json')).size, 'seu ways', seu.ways.length, 'outline', !!seu.outline);
