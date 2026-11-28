# Map generation

Run `node scripts/generate-map.mjs` from `frontend/`. The Node built-in-only script deterministically writes `src/config/map.json` and changes only `home`, `work` and `routine[].cell` in `protagonists.json`.

The hand-authored 96×72 geography keeps the starter village and the Seu Vella hill at their original coordinates (top-left) and grows right and down. The Segre crosses diagonally with gentle curves, with a walkable riverside strip (`park`) on the starting bank. The Gardeny hill (south-west, landmark `gardeny`) is not buildable. It uses no external geographic/OSM data. It produces 20 residential buildings plus Jordi's bar (50 residents total), the connected starting roads, a park plaza, the catalog items, the `seu_vella` and `gardeny` landmarks and six districts (Centre Històric, La Ribera, Pardinyes, Gardeny, Espai de creixement on bank a; Cappont on bank b). All initial construction is on bank a; Cappont starts without buildings, roads or bridges.

The first four protagonists occupy actual buildings: Jordi lives/works at the bar, and Montse faces the plaza across a street. Future protagonists have free cells in their intended growth areas. River points use fractional grid coordinates and extend to the map boundary; logical water tiles remain the placement truth. Tiles are row-major (`y * width + x`).

After generation run `npm test` and `npm run build`. Generation is repeatable and does not change protagonist profiles, needs, group memberships or other data.
