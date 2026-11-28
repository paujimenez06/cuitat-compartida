import type { BusLine, Cell, GameState } from '../core/contracts';
import { cellKey, createRoadNetwork, findPath, type RoadNetwork } from './routes';

export function circularBusPath(network: RoadNetwork, stops: readonly Cell[]): Cell[] | null {
  if (stops.length < 2 || new Set(stops.map(cellKey)).size < 2) return null;
  const path: Cell[] = [];
  for (let i = 0; i < stops.length; i++) {
    const segment = findPath(network, stops[i], stops[(i + 1) % stops.length], 'bus');
    if (!segment || segment.length < 2) return null;
    path.push(...(i === 0 ? segment : segment.slice(1)));
  }
  return path;
}

export function usableBusLines(state: GameState, network: RoadNetwork): BusLine[] {
  return state.busLines.flatMap(line => {
    if (!line.stops.every(stop => network.roads.get(cellKey(stop))?.type !== 'vianants' && network.roads.has(cellKey(stop)))) return [];
    const path = circularBusPath(network, line.stops);
    return path ? [{ ...structuredClone(line), path }] : [];
  });
}

export function createBusLine(state: GameState, stops: readonly Cell[], network = createRoadNetwork(state.roads)): BusLine | null {
  network.update(state.roads);
  const resolved: Cell[] = [];
  for (const stop of stops) {
    const road = network.roads.get(cellKey(stop));
    if (road?.type === 'vianants') return null;
    const placedStop = state.items.some(item => item.itemId === 'bus_stop' && cellKey(item.cell) === cellKey(stop));
    const cell = road?.cell ?? (placedStop ? network.entrances(stop, 'bus')[0] : undefined);
    if (!cell) return null;
    if (resolved.length && cellKey(resolved.at(-1)!) === cellKey(cell)) continue;
    resolved.push({ ...cell });
  }
  if (resolved.length > 1 && cellKey(resolved[0]) === cellKey(resolved.at(-1)!)) resolved.pop();
  const path = circularBusPath(network, resolved);
  if (!path) return null;
  let number = 1;
  const used = new Set([...state.busLines.map(line => line.id), ...state.decisions.map(decision => decision.id)]);
  while (used.has(`bus-line-${number}`) || used.has(`bus-create-${number}`)) number++;
  const line: BusLine = { id: `bus-line-${number}`, name: `Línia ${number}`, stops: resolved, path };
  state.busLines.push(line);
  state.decisions.push({ id: `bus-create-${number}`, day: state.time.day, kind: 'createBusLine', summary: `Creació de ${line.name.toLowerCase()}`, impacts: [] });
  return structuredClone(line);
}

export function removeBusLine(state: GameState, id: string): boolean {
  const index = state.busLines.findIndex(line => line.id === id);
  if (index < 0) return false;
  const [line] = state.busLines.splice(index, 1);
  state.decisions.push({ id: `bus-remove-${id}-${state.decisions.length}`, day: state.time.day,
    kind: 'removeBusLine', summary: `Retirada de ${line.name.toLowerCase()}`, impacts: [] });
  return true;
}
