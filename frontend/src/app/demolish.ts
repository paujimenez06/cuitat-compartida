import type { CatalogItem, Cell, GameState } from '../core/contracts';
import {
  computeTargets, planRoadRemoval, removeBuilding, removeRoads, type BuildForecast, type Engine, type RoadRemovalPlan,
} from '../engine';
import { compareTargets } from './decisions';

const key = (cell: Cell): string => `${cell.x},${cell.y}`;

/** What the "Enderrocar" tool would remove at the selected cells (task 012). */
export type DemolishTarget =
  | { kind: 'items'; uids: string[]; cells: Cell[]; refund: number }
  | { kind: 'building'; uid: string; cell: Cell }
  | { kind: 'roads'; plan: RoadRemovalPlan };

function itemsAt(state: GameState, catalog: readonly CatalogItem[], cell: Cell) {
  return state.items.filter(placed => {
    const size = catalog.find(item => item.id === placed.itemId)?.size ?? { width: 1, height: 1 };
    return cell.x >= placed.cell.x && cell.x < placed.cell.x + size.width
      && cell.y >= placed.cell.y && cell.y < placed.cell.y + size.height;
  });
}

/**
 * A tap removes, in order: the items on that cell (street furniture first), else the building,
 * else the road. A straight drag removes road cells. Terrain, water and landmarks never.
 */
export function demolishTarget(engine: Engine, cells: readonly Cell[]): DemolishTarget | null {
  const { state, config } = engine;
  const ratio = config.balance.economy.refundRatio;
  if (cells.length === 1) {
    const cell = cells[0];
    const items = itemsAt(state, config.catalog, cell);
    if (items.length) {
      const refund = items.reduce((sum, placed) => sum + (config.catalog.find(item => item.id === placed.itemId)?.cost ?? 0) * ratio, 0);
      return { kind: 'items', uids: items.map(item => item.uid), cells: items.map(item => item.cell), refund };
    }
    const building = state.buildings.find(entry => key(entry.cell) === key(cell));
    if (building) return { kind: 'building', uid: building.uid, cell: { ...building.cell } };
  }
  const plan = planRoadRemoval(state, engine.map, config.catalog, cells, ratio);
  return plan.cells.length ? { kind: 'roads', plan } : null;
}

export function demolishCells(target: DemolishTarget): Cell[] {
  return target.kind === 'roads' ? target.plan.cells : target.kind === 'building' ? [target.cell] : target.cells;
}

export function describeDemolish(target: DemolishTarget, catalog: readonly CatalogItem[], state: GameState): { title: string; detail: string; warning: string | null } {
  const euros = (value: number) => `${Math.round(value).toLocaleString('ca-ES')} €`;
  if (target.kind === 'items') {
    const names = target.uids.map(uid => catalog.find(item => item.id === state.items.find(placed => placed.uid === uid)?.itemId)?.name ?? 'Element');
    return { title: 'Enderrocar', detail: `${names.join(', ')} · es recuperen ${euros(target.refund)}`, warning: null };
  }
  if (target.kind === 'building') {
    const building = state.buildings.find(entry => entry.uid === target.uid);
    const people = building ? building.residents || Math.round(building.jobs * building.occupancy) : 0;
    return { title: 'Enderrocar edifici', detail: `La zona queda pintada i buida.`,
      warning: people ? `${people} persones hauran de marxar d'aquest edifici.` : null };
  }
  const { plan } = target;
  const lost = plan.buildingsWithoutAccess.length;
  return {
    title: 'Enderrocar carrer',
    detail: `${plan.cells.length} ${plan.cells.length === 1 ? 'casella' : 'caselles'} · es recuperen ${euros(plan.refund)}`
      + (plan.items.length ? ` · es retiren ${plan.items.length} elements de la vorera` : ''),
    warning: lost ? `${lost} ${lost === 1 ? 'casa es quedarà' : 'cases es quedaran'} sense accés i ${lost === 1 ? 'es buidarà' : 'es buidaran'}.` : null,
  };
}

/** Same rules on a copy: who gains and who loses if we demolish (preview ▲▼). */
export function forecastDemolish(engine: Engine, target: DemolishTarget): BuildForecast {
  const before = computeTargets(engine.map, engine.state, engine.state.time.period, engine.config);
  const copy = structuredClone(engine.state);
  const ratio = engine.config.balance.economy.refundRatio;
  if (target.kind === 'items') copy.items = copy.items.filter(item => !target.uids.includes(item.uid));
  else if (target.kind === 'building') removeBuilding(copy, target.uid);
  else removeRoads(copy, engine.map, engine.config.catalog, target.plan.cells, ratio);
  return compareTargets(before, computeTargets(engine.map, copy, copy.time.period, engine.config));
}

/** Apply through the engine facade so events and happiness refresh as usual. */
export function applyDemolish(engine: Engine, target: DemolishTarget): boolean {
  if (target.kind === 'items') return target.uids.map(uid => engine.removeItem(uid)).some(Boolean);
  if (target.kind === 'building') return engine.demolishBuilding(target.uid);
  return engine.demolishRoads(target.plan.cells) !== null;
}
