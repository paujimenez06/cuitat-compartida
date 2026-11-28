/** Test-only fixtures. Production simulation code imports grid.ts, not the Engine facade. */
import type { Building, GameState, MapData } from "../core/contracts";
import { createGame } from "../engine/state";
import { balance, catalog } from "../config";
import type { SimConfig } from "./types";

export function fixture(): {
  state: GameState;
  map: MapData;
  config: SimConfig;
} {
  const map: MapData = {
    width: 12,
    height: 8,
    tiles: new Array(96).fill("grass"),
    initialBuildings: [],
    // A street along row 3: rows 2 and 4 have frontage (task 012).
    initialRoads: Array.from({ length: 12 }, (_, x) => ({ cell: { x, y: 3 }, type: "carrer" as const, bikeLane: false })),
    initialItems: [],
    landmarks: [],
    districts: [],
    riverPath: [],
  };
  for (let x = 0; x < map.width; x++) map.tiles[3 * map.width + x] = "road";
  const config: SimConfig = {
    balance: structuredClone(balance),
    catalog: structuredClone(catalog),
  };
  const state = createGame(map);
  state.protagonists = [];
  state.money = 100;
  return { state, map, config };
}

export function building(
  uid: string,
  zone: Building["zone"],
  residents = 0,
  jobs = 0,
): Building {
  return {
    uid,
    cell: { x: 0, y: 2 },
    zone,
    residents,
    jobs,
    occupancy: 1,
    satisfaction: 60,
    density: 1,
  };
}
