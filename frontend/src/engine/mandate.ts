import { COLECTIVOS, type CityIndicators, type ColectivoDeltas, type ColectivoScores, type DecisionRecord,
  type GameState, type HappinessHistoryEntry } from '../core/contracts';

export interface MandateDecision { decision: DecisionRecord; magnitude: number; winners: ColectivoDeltas; losers: ColectivoDeltas }
export interface MandateReviewData {
  fromDay: number; toDay: number; start: ColectivoScores; end: ColectivoScores; difference: ColectivoScores;
  decisions: MandateDecision[]; indicators: CityIndicators; history: HappinessHistoryEntry[];
}
const buildScores = (read: (id: typeof COLECTIVOS[number]) => number): ColectivoScores => Object.fromEntries(COLECTIVOS.map(id => [id, read(id)])) as ColectivoScores;

export function buildMandateReview(state: GameState, fromDay: number, toDay: number): MandateReviewData {
  if (!Number.isInteger(fromDay) || !Number.isInteger(toDay) || fromDay < 0 || toDay < fromDay) throw new RangeError('Invalid mandate interval');
  const ordered = [...state.happinessHistory].sort((a, b) => a.day - b.day);
  const at = (day: number) => ordered.filter(entry => entry.day <= day).at(-1)?.happiness.byGroup
    ?? ordered.find(entry => entry.day >= day)?.happiness.byGroup ?? state.happiness.byGroup;
  // History is one snapshot per day, taken when the day starts (at night). Today's end is the current
  // value instead, so a review opened in the morning does not compare a morning with a night.
  const start = { ...at(fromDay) }, end = { ...(toDay === state.time.day ? state.happiness.byGroup : at(toDay)) };
  const candidates = state.decisions.filter(decision => decision.day >= fromDay && decision.day <= toDay).map((decision, index) => ({
    decision, index, magnitude: decision.impacts.reduce((sum, impact) => sum + Math.abs(impact.delta), 0),
  })).filter(entry => entry.magnitude > 0 || /buy|build|construction|road|policy|zone|bus/i.test(entry.decision.kind));
  candidates.sort((a, b) => b.magnitude - a.magnitude || b.decision.day - a.decision.day || b.index - a.index);
  const decisions = candidates.slice(0, 5).map(({ decision, magnitude }) => {
    const deltas: ColectivoDeltas = {};
    for (const impact of decision.impacts) {
      const groups = impact.target.kind === 'colectivo' ? [impact.target.id]
        : state.protagonists.find(person => person.id === impact.target.id)?.groupIds ?? [];
      for (const id of groups) deltas[id] = (deltas[id] ?? 0) + impact.delta;
    }
    return { decision: structuredClone(decision), magnitude,
      winners: Object.fromEntries(Object.entries(deltas).filter(([, value]) => value > 0)),
      losers: Object.fromEntries(Object.entries(deltas).filter(([, value]) => value < 0)) };
  });
  return { fromDay, toDay, start, end, difference: buildScores(id => end[id] - start[id]), decisions,
    indicators: { ...state.indicators }, history: structuredClone([
      ...ordered.filter(entry => entry.day >= fromDay && entry.day <= toDay && !(toDay === state.time.day && entry.day === toDay)),
      ...(toDay === state.time.day ? [{ day: toDay, happiness: state.happiness }] : []),
    ]) };
}
