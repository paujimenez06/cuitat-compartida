import { COLECTIVOS, type Cell, type ColectivoId, type GameState } from '../core/contracts';

export const RESIDENT_SHARES: Readonly<Record<ColectivoId, number>> = {
  joves: 0.12, gent_gran: 0.18, families: 0.25, dones_nit: 0.10,
  mobilitat_reduida: 0.06, nouvinguts: 0.11, estudiants: 0.12, comerciants: 0.06,
};
export interface PopulationSite { cell: Cell; people: number }
export type GroupPopulation = Record<ColectivoId, PopulationSite[]>;

/** Fractional people preserve the exact provisional split even in small buildings. */
export function populationByGroup(state: GameState): GroupPopulation {
  const groups: GroupPopulation = { joves: [], gent_gran: [], families: [], comerciants: [],
    dones_nit: [], mobilitat_reduida: [], nouvinguts: [], estudiants: [] };
  for (const building of state.buildings) {
    if (building.zone === 'residential' && building.residents > 0) {
      for (const id of COLECTIVOS) groups[id].push({ cell: { ...building.cell }, people: building.residents * RESIDENT_SHARES[id] });
    } else if (building.zone === 'commercial' && building.jobs * building.occupancy > 0) {
      groups.comerciants.push({ cell: { ...building.cell }, people: building.jobs * building.occupancy });
    }
  }
  return groups;
}
