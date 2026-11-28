// Deterministic, hand-authored geography inspired by docs/prototype/lleida3d.html.
// No external geographic data or OpenStreetMap data is used.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const config = fileURLToPath(new URL("../src/config/", import.meta.url));
// 96 × 72 (task 018). The poble, the Seu Vella hill and their coordinates do not move:
// the map grows to the right and downwards.
const width = 96,
  height = 72;
/** Centre line of the Segre: diagonal from the north-east to the south-west, gentle bends. */
const riverX = (y) => 62 - 0.36 * y + 2.6 * Math.sin(y / 6);
const RIVER_HALF = 2.1;
/** Riverside walk (canalització): a 2-cell park strip along the starting bank. */
const RIBERA = [RIVER_HALF, RIVER_HALF + 2];
const GARDENY = { x: 12, y: 50, r: 5.5 };
const tiles = Array.from({ length: width * height }, (_, index) => {
  const x = index % width,
    y = Math.floor(index / width);
  const fromRiver = riverX(y + 0.5) - (x + 0.5); // > 0: starting bank (a)
  if (Math.abs(fromRiver) < RIVER_HALF) return "water";
  if (Math.hypot(x - 15, y - 12) < 5.8) return "hill"; // Seu Vella
  if (Math.hypot(x - GARDENY.x, y - GARDENY.y) < GARDENY.r) return "hill"; // Gardeny
  if (fromRiver >= RIBERA[0] && fromRiver < RIBERA[1]) return "park"; // riverside walk
  return "grass";
});
const cellKey = ({ x, y }) => `${x},${y}`;
const roads = new Map();
const addRoad = (x, y) => {
  x -= 4;
  if (tiles[y * width + x] !== "grass")
    throw new Error(`Blocked initial road ${x},${y}`);
  roads.set(`${x},${y}`, { cell: { x, y }, type: "carrer", bikeLane: false });
};
for (const y of [21, 25, 29]) for (let x = 9; x <= 27; x++) addRoad(x, y);
for (const x of [10, 18, 26]) for (let y = 20; y <= 30; y++) addRoad(x, y);
for (const { cell } of roads.values()) tiles[cell.y * width + cell.x] = "road";

const initialBuildings = [];
for (const y of [20, 26])
  for (const x of [11, 12, 14, 15, 16, 19, 20, 22, 23, 24]) {
    initialBuildings.push({
      uid: `home-${x - 4}-${y}`,
      cell: { x: x - 4, y },
      zone: "residential",
      density: 1,
      residents: initialBuildings.length < 8 ? 3 : 2,
      jobs: 0,
      occupancy: 1,
      satisfaction: 60,
    });
  }
initialBuildings.push({
  uid: "bar-jordi",
  cell: { x: 19, y: 24 },
  zone: "commercial",
  density: 1,
  residents: 2,
  jobs: 3,
  occupancy: 1,
  satisfaction: 60,
});
for (const { cell } of initialBuildings)
  tiles[cell.y * width + cell.x] = "building";
for (let y = 22; y <= 24; y++)
  for (let x = 15; x <= 18; x++) tiles[y * width + x] = "park";
const itemSpecs = [
  ["tree", 11, 22],
  ["tree", 12, 24],
  ["tree", 14, 22],
  ["tree", 16, 24],
  ["tree", 19, 22],
  ["tree", 22, 22],
  ["tree", 22, 24],
  ["tree", 24, 22],
  ["bench", 20, 22],
  ["backrest_bench", 20, 24],
  ["bench", 21, 24],
  ["streetlight", 9, 22],
  ["streetlight", 17, 22],
  ["streetlight", 25, 22],
  ["streetlight", 9, 26],
  ["streetlight", 17, 26],
  ["streetlight", 25, 26],
  ["bin", 21, 22],
];
const initialItems = itemSpecs.map(([itemId, x, y], i) => ({
  uid: `initial-${i}`,
  itemId,
  cell: { x: x - 4, y },
}));
const occupied = new Set(
  [...initialBuildings, ...initialItems].map((v) => cellKey(v.cell)),
);
if (occupied.size !== initialBuildings.length + initialItems.length)
  throw new Error("Overlapping initial objects");
const cellsWhere = (predicate) =>
  Array.from({ length: width * height }, (_, i) => ({
    x: i % width,
    y: Math.floor(i / width),
  })).filter(
    (cell) =>
      predicate(cell) &&
      !["water", "hill"].includes(tiles[cell.y * width + cell.x]),
  );
const map = {
  width,
  height,
  tiles,
  initialRoads: [...roads.values()],
  initialBuildings,
  initialItems,
  landmarks: [
    {
      id: "seu_vella",
      name: "Seu Vella",
      cell: { x: 13, y: 10 },
      size: { width: 5, height: 4 },
    },
    {
      id: "gardeny",
      name: "Castell de Gardeny",
      cell: { x: GARDENY.x - 2, y: GARDENY.y - 2 },
      size: { width: 4, height: 3 },
    },
  ],
  // Names only: no district is described as anything (GDD 10.1).
  districts: (() => {
    const bankA = ({ x, y }) => riverX(y + 0.5) - (x + 0.5) >= RIVER_HALF;
    const fromRiver = ({ x, y }) => riverX(y + 0.5) - (x + 0.5);
    const centre = ({ x, y }) => x >= 4 && x <= 23 && y >= 19 && y <= 30;
    const ribera = (cell) => bankA(cell) && fromRiver(cell) < 8 && !centre(cell);
    const gardeny = ({ x, y }) => Math.hypot(x - GARDENY.x, y - GARDENY.y) < GARDENY.r + 6;
    return [
      { id: "centre_historic", name: "Centre Històric", bank: "a", cells: cellsWhere(centre) },
      { id: "la_ribera", name: "La Ribera", bank: "a", cells: cellsWhere(ribera) },
      {
        id: "pardinyes", name: "Pardinyes", bank: "a",
        cells: cellsWhere((cell) => bankA(cell) && !ribera(cell) && cell.y <= 17 && cell.x >= 22),
      },
      { id: "gardeny", name: "Gardeny", bank: "a", cells: cellsWhere((cell) => bankA(cell) && !ribera(cell) && gardeny(cell)) },
      {
        id: "creixement_sud", name: "Espai de creixement", bank: "a",
        cells: cellsWhere((cell) => bankA(cell) && !ribera(cell) && !gardeny(cell) && cell.y >= 31),
      },
      { id: "cappont", name: "Cappont", bank: "b", cells: cellsWhere((cell) => fromRiver(cell) <= -RIVER_HALF - 0.5) },
    ];
  })(),
  riverPath: Array.from({ length: height / 2 + 1 }, (_, i) => ({
    x: Number((riverX(i * 2) - 0.5).toFixed(4)),
    y: i * 2 - 0.5,
  })),
};
writeFileSync(`${config}map.json`, `${JSON.stringify(map, null, 2)}\n`);

const protagonists = JSON.parse(
  readFileSync(`${config}protagonists.json`, "utf8"),
);
const locations = {
  montse: {
    home: [20, 20],
    work: null,
    route: [
      [21, 22],
      [20, 23],
      [20, 20],
      [20, 20],
    ],
  },
  pau: {
    home: [14, 26],
    work: [15, 20],
    route: [
      [15, 20],
      [16, 24],
      [20, 23],
      [14, 26],
    ],
  },
  jordi: {
    home: [23, 24],
    work: [23, 24],
    route: [
      [23, 24],
      [20, 23], // the bar's terrace on the plaza
      [20, 23],
      [23, 24],
    ],
  },
  laia: {
    home: [19, 26],
    work: [22, 20],
    route: [
      [22, 20],
      [20, 23],
      [23, 24],
      [19, 26],
    ],
  },
  josep: {
    home: [12, 34],
    work: null,
    route: [
      [13, 34],
      [12, 35],
      [12, 34],
      [12, 34],
    ],
  },
  amina: {
    home: [6, 36],
    work: [7, 36],
    route: [
      [7, 36],
      [8, 36],
      [6, 36],
      [6, 36],
    ],
  },
  marta: {
    home: [58, 40],
    work: [61, 40],
    route: [
      [58, 40],
      [58, 40],
      [61, 40],
      [61, 40],
    ],
  },
  ramon: {
    home: [58, 26],
    work: [60, 26],
    route: [
      [60, 26],
      [60, 26],
      [59, 27],
      [58, 26],
    ],
  },
};
const cell = (point) => (point ? { x: point[0], y: point[1] } : null);
for (const [id, location] of Object.entries(locations)) {
  for (const point of [location.home, location.work, ...location.route].filter(Boolean)) {
    const shift = ["montse", "pau", "jordi", "laia"].includes(id) ? 4 : 0;
    const tile = tiles[point[1] * width + point[0] - shift];
    if (tile === "water" || tile === "hill") throw new Error(`${id} at ${point} is on ${tile}`);
  }
}
for (const person of protagonists) {
  const location = locations[person.id];
  person.home = cell(location.home);
  person.work = cell(location.work);
  person.routine.forEach((entry, i) => {
    entry.cell = cell(location.route[i]);
  });
  if (person.unlockMilestone === "poble") {
    person.home.x -= 4;
    if (person.work) person.work.x -= 4;
    person.routine.forEach((entry) => {
      entry.cell.x -= 4;
    });
  }
}
writeFileSync(
  `${config}protagonists.json`,
  `${JSON.stringify(protagonists, null, 2)}\n`,
);
console.log(
  `Generated ${width} × ${height}, ${initialBuildings.length} buildings, ${roads.size} road cells.`,
);
