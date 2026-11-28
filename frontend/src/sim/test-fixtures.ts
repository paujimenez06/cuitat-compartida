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
    initialRoads: [{ cell: { x: 2, y: 3 }, type: "carrer", bikeLane: false }],
    initialItems: [],
    landmarks: [],
    districts: [],
    riverPath: [],
  };
  map.tiles[3 * map.width + 2] = "road";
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
    cell: { x: 0, y: 0 },
    zone,
    residents,
    jobs,
    occupancy: 1,
    satisfaction: 60,
    density: 1,
  };
}
