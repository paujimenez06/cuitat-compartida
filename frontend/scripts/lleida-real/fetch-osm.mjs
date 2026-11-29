// Usage: node fetch-osm.mjs <raw-dir>
// Fetch OSM layers for the Lleida bbox from Overpass with mirror fallback + exponential backoff.
import fs from 'node:fs';
const OUT = process.argv[2];
const BB = '41.56,0.53,41.68,0.71';
const Q = {
  roads: `[out:json][timeout:300];(way["highway"](${BB});way["railway"](${BB});way["aeroway"](${BB}););out tags geom;`,
  areas: `[out:json][timeout:300];(
    way["natural"](${BB});relation["natural"]["type"="multipolygon"](${BB});
    way["waterway"](${BB});relation["waterway"](${BB});way["water"](${BB});relation["water"](${BB});
    way["landuse"](${BB});relation["landuse"]["type"="multipolygon"](${BB});
    way["leisure"](${BB});relation["leisure"]["type"="multipolygon"](${BB});
    way["amenity"~"parking|school|university|college|hospital|grave_yard"](${BB});
    way["barrier"~"city_wall|retaining_wall"](${BB});way["man_made"~"bridge|pier|embankment|dyke"](${BB});
    way["place"~"square"](${BB});way["area:highway"](${BB});
  );out geom;`,
  pois: `[out:json][timeout:300];(
    node["place"](${BB});way["place"](${BB});
    nwr["historic"](${BB});nwr["tourism"~"museum|attraction|viewpoint|artwork|gallery|hotel"](${BB});
    nwr["amenity"~"townhall|place_of_worship|theatre|arts_centre|hospital|university|college|library|bus_station|marketplace|courthouse|conference_centre|police|fire_station|stadium"](${BB});
    nwr["building"]["name"](${BB});nwr["leisure"~"stadium|sports_centre|park"]["name"](${BB});nwr["railway"="station"](${BB});
    nwr["landuse"="industrial"]["name"](${BB});nwr["shop"="mall"](${BB});
  );out tags center;`,
  seu: `[out:json][timeout:120];(relation(4008211);way(r);nwr(41.6160,0.6220,41.6200,0.6290)["building:part"];nwr(41.6150,0.6200,41.6215,0.6300)["barrier"];nwr(41.6150,0.6200,41.6215,0.6300)["building"];nwr(41.6150,0.6200,41.6215,0.6300)["historic"];nwr(41.6150,0.6200,41.6215,0.6300)["highway"];nwr(41.6150,0.6200,41.6215,0.6300)["leisure"];);out geom;`,
};
const MIRRORS = ['https://overpass-api.de/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (const [name, q] of Object.entries(Q)) {
  const file = `${OUT}/osm_${name}.json`;
  if (fs.existsSync(file)) { console.log('skip', name); continue; }
  let wait = 15000, ok = false;
  for (let attempt = 0; attempt < 14 && !ok; attempt++) {
    const url = MIRRORS[attempt % MIRRORS.length];
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'lleida-maqueta/0.1 (hackathon demo)', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(360000) });
      const t = await r.text();
      if (r.ok && t.startsWith('{') && !t.includes('"remark": "runtime error')) { fs.writeFileSync(file, t); console.log('ok', name, url, t.length); ok = true; break; }
      console.log('fail', name, url, r.status, t.slice(0, 80).replace(/\s+/g, ' '));
    } catch (e) { console.log('err', name, url, e.message); }
    if (attempt % MIRRORS.length === MIRRORS.length - 1) { await sleep(wait); wait = Math.min(wait * 2, 120000); }
  }
  if (!ok) console.log('GAVE UP', name);
}
