# Map generation

Run `node scripts/generate-map.mjs` from `frontend/`. The Node built-in-only script deterministically writes `src/config/map.json` and changes only `home`, `work` and `routine[].cell` in `protagonists.json`.

The hand-authored 64×48 geography follows the prototype's sinusoidal river and hill. It uses no external geographic/OSM data. It produces 20 residential buildings plus Jordi's bar (50 residents total), 81 connected starting road cells, a park plaza, 18 catalog items, a Seu Vella landmark and four districts. All initial construction is on bank a; Cappont starts without buildings, roads or bridges. The west/southwest area remains free for growth.

The first four protagonists occupy actual buildings: Jordi lives/works at the bar, and Montse faces the plaza across a street. Future protagonists have free cells in their intended growth areas. River points use fractional grid coordinates and extend to the map boundary; logical water tiles remain the placement truth. Tiles are row-major (`y * width + x`).

After generation run `npm test` and `npm run build`. Generation is repeatable and does not change protagonist profiles, needs, group memberships or other data.
