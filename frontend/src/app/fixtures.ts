import type { MapData } from '../core/contracts';
import { createGame } from '../engine/state';
import { canZoneCell } from '../sim/zones';
import { isAdjacentToRoad } from '../engine/grid';
import { balance, catalog } from '../config';

/** Opt-in development load test. The normal game and its storage are never changed. */
export function createCityFixture(map: MapData) {
  const state = createGame(map);
  const reserved = new Set(['17,20', '10,27', '11,27', '10,28', '11,28']);
  let added = 0;
  for (let y = 0; y < map.height && state.buildings.length < 60; y++) {
    for (let x = 0; x < map.width && state.buildings.length < 60; x++) {
      const cell = { x, y };
      if (reserved.has(`${x},${y}`) || !isAdjacentToRoad(state.roads, cell) || !canZoneCell(state, map, cell, { balance, catalog })) continue;
      const residential = added % 3 !== 0;
      state.buildings.push({ uid: `load-test-${added}`, cell, zone: residential ? 'residential' : added % 2 ? 'commercial' : 'work',
        density: 1, residents: residential ? 24 : 0, jobs: residential ? 0 : 30, occupancy: 1, satisfaction: 60 });
      added++;
    }
  }
  state.milestone = 'vila';
  state.money = 50000;
  return state;
}
