import type { GameState, MapData } from '../core/contracts';

/**
 * "Veure la ciutat com…" only means something where people live and walk: the map is tinted on built cells
 * (roads, zones, buildings, items) at full strength and one cell around them at 60 %; open fields stay clear.
 * Render reads `mask` (MaskedHeatmap) and stretches the colours over this area.
 */
export function cityMask(map: MapData, state: GameState): number[] {
  const { width, height } = map;
  const built = new Uint8Array(width * height);
  const mark = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < width && y < height) built[y * width + x] = 1; };
  for (const road of state.roads) mark(road.cell.x, road.cell.y);
  for (const zone of state.zones) mark(zone.cell.x, zone.cell.y);
  for (const building of state.buildings) mark(building.cell.x, building.cell.y);
  for (const item of state.items) mark(item.cell.x, item.cell.y);
  const mask = new Array<number>(width * height).fill(0);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (built[y * width + x]) { mask[y * width + x] = 1; continue; }
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && built[ny * width + nx]) { near = true; break; }
    }
    if (near) mask[y * width + x] = 0.6;
  }
  return mask;
}
