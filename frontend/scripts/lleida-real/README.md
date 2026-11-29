# Lleida 3D amb dades reals (`lleida.html`)

Maqueta 3D de Lleida per a la presentació, separada del joc (no fa servir la quadrícula ni el motor).
S'obre amb el servidor de desenvolupament: `npm run dev` i després `http://localhost:5173/lleida.html`.

## Fonts de dades
| Capa | Font | Llicència |
|---|---|---|
| Relleu | MDT05 (LiDAR, 5 m) de l'IGN, servei WCS `servicios.idee.es/wcs-inspire/mdt` | CC BY 4.0 |
| Edificis | Cadastre INSPIRE Buildings de Lleida (codi 25900): cada `BuildingPart` amb el nombre real de plantes i l'ús | Dirección General del Catastro |
| Carrers, noms, aigua, usos del sòl, barris | OpenStreetMap via Overpass | ODbL (cal citar «© col·laboradors d'OpenStreetMap») |
| Seu Vella i Suda | Modelades a mà a `src/lleida-real/seuVella.ts` sobre la planta d'OSM | — |

## Regenerar `public/lleida-real/`
Les dades en brut no són al repo. Amb Node 22+:
```
mkdir raw raw/dem raw/catastro
node scripts/lleida-real/fetch-osm.mjs raw          # osm_roads/areas/pois/seu.json (Overpass; reintenta si està saturat)
# Relleu: 24 rajoles GeoTIFF de 0,03° (lat 41.56–41.68, lon 0.53–0.71), CoverageId=Elevacion4258_5, a raw/dem/
# Cadastre: https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/25/25900-LLEIDA/A.ES.SDGC.BU.25900.zip descomprimit a raw/catastro/
node scripts/lleida-real/build-terrain.mjs raw/dem public/lleida-real
node scripts/lleida-real/build-buildings.mjs raw/catastro public/lleida-real
node scripts/lleida-real/build-osm.mjs raw public/lleida-real
```

## Fitxers
- `world.mjs`: marc comú en metres (UTM 31N, origen E 302000 / N 4610000, a tocar de la Seu Vella).
- `geo.mjs`: conversió lat/lon ↔ UTM 31N. `tiff.mjs`: lector GeoTIFF mínim.
- `build-terrain.mjs` → `terrain.bin` (malla de 10 m), `build-buildings.mjs` → `buildings.bin`, `build-osm.mjs` → `osm.json`.

## Visor (`src/lleida-real/`)
- `main.ts`: escena, llum (dia / capvespre / nit), panell i càrrega.
- `terrain.ts`: relleu en trossos + textura del sòl pintada amb els usos d'OSM.
- `roads.ts`: carrers, marques viàries, ponts amb pilars, canals i muralles.
- `buildings.ts`: edificis extruïts amb finestres per planta (i enceses de nit).
- `seuVella.ts`: la Seu Vella (claustre, campanar, nau, transsepte, cimbori, absis, portes) i la Suda.
- `labels.ts`: noms de carrer sobre l'asfalt, barris, monuments i números de carretera.
- `trees.ts`: arbres de parcs, boscos, cementiris i fruiters de l'horta. `tour.ts`: recorregut guiat.

## Lleida real dins del joc

`build-game-map.mjs` converteix les dades reals a la quadrícula del joc i escriu `src/config/map-real.json` i `src/config/map-real-city.json`. La quadrícula és de 128×96 caselles de 20 m, girada 45° perquè quadri amb els carrers del centre. Per regenerar-los: `node scripts/lleida-real/build-game-map.mjs --ascii`. L'opció `--ascii` imprimeix el mapa en text.

Aquesta demo és privada de l'equip: el joc normal comença sempre al mapa clàssic. S'obre així:
- `/?lleida`: tota la ciutat real (carrers i edificis ajustats a la quadrícula).
- `/?lleida=poble`: comença amb el poble al peu de la Seu.
- `/lleida.html`: la maqueta 3D, amb botons per anar al joc.
