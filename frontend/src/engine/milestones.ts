import { milestones as defaultMilestones } from '../config';
import { COLECTIVOS, type GameState, type Milestone, type MilestoneId, type Protagonist } from '../core/contracts';

export interface MilestoneProgress {
  current: Milestone;
  next: Milestone | null;
  population: number;
  /** Groups below the balance the next milestone requires (GDD 12: growth needs balance). */
  blockingGroups: string[];
  ready: boolean;
}

export const population = (state: GameState): number =>
  state.buildings.reduce((sum, building) => sum + building.residents, 0);

export function milestoneProgress(state: GameState, list: readonly Milestone[] = defaultMilestones): MilestoneProgress {
  const index = Math.max(0, list.findIndex(milestone => milestone.id === state.milestone));
  const next = list[index + 1] ?? null;
  const people = population(state);
  const minimum = next?.minimumBalance ?? null;
  const blockingGroups = minimum === null ? [] : COLECTIVOS.filter(id => state.happiness.byGroup[id] < minimum);
  return {
    current: list[index],
    next,
    population: people,
    blockingGroups,
    ready: Boolean(next) && people >= next!.population && blockingGroups.length === 0,
  };
}

/**
 * Advance at most one milestone and add the protagonists it brings.
 * Returns the reached milestone id, or null if nothing changed.
 */
export function checkMilestone(
  state: GameState,
  protagonists: readonly Protagonist[],
  list: readonly Milestone[] = defaultMilestones,
): MilestoneId | null {
  const progress = milestoneProgress(state, list);
  if (!progress.ready || !progress.next) return null;
  const reached = progress.next;
  state.milestone = reached.id;
  for (const person of protagonists) {
    if (person.unlockMilestone !== reached.id) continue;
    if (state.protagonists.some(existing => existing.id === person.id)) continue;
    state.protagonists.push(structuredClone(person));
  }
  state.decisions.push({
    id: `milestone-${reached.id}`,
    day: state.time.day,
    kind: 'milestone',
    summary: `La ciutat arriba a ${reached.name} (${progress.population} habitants)`,
    impacts: [],
  });
  return reached.id;
}
