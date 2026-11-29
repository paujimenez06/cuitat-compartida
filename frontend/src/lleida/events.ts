import { COLECTIVOS, type GameState, type Impact } from '../core/contracts';
import type { Season } from './seasons';

/**
 * Lleida events (no DOM, no Three.js): the winter fog ("boira"), Lo Marraco, the Aplec del Caragol,
 * the newspaper calendar and the secret "Lleida t'estima" ending. The state travels inside the saved
 * game as an extra field (`state.lleida`), so saves and undo keep it.
 */
export interface LleidaState {
  /** Current fog: game seconds left, clicks on "Bufar la boira" and whether extra lamps were paid. */
  fog: { remaining: number; blows: number; lamps: boolean } | null;
  /** Game seconds since the last fog roll. */
  fogClock: number;
  /** First game day when Lo Marraco can be summoned again. */
  marracoDay: number;
  aplec: 'pending' | 'decision' | 'done';
  /** Last game day with a new front page (−1 = none yet). */
  newspaperDay: number;
  ending: boolean;
  achievements: string[];
}

export type GameWithLleida = GameState & { lleida?: LleidaState };

export const RULES = {
  /** Every 2 minutes of game time the fog may come in (more likely in winter, never in summer). */
  fogCheckSeconds: 120,
  fogChance: { primavera: 0.05, estiu: 0, tardor: 0.12, hivern: 0.25 } as Record<Season, number>,
  fogSeconds: 200,
  fogIncomeRatio: 0.85,
  fogMood: -2,
  blowsToClear: 20,
  lampsCost: 400,
  lampsSeconds: 25,
  marracoComplaints: 3,
  marracoCooldownDays: 2,
  aplecPopulation: 500,
  aplecIncome: 3000,
  aplecTourists: 500,
  binsCost: 1200,
  newspaperEveryDays: 3,
  endingCoexistence: 90,
  endingPopulation: 200,
} as const;

export function lleidaState(state: GameState): LleidaState {
  const game = state as GameWithLleida;
  game.lleida ??= { fog: null, fogClock: 0, marracoDay: 0, aplec: 'pending', newspaperDay: -1, ending: false, achievements: [] };
  return game.lleida;
}

/** A group effect; the memory text is the cause given to ApplyImpacts. */
export type GroupImpact = Omit<Impact, 'memory'>;

const everyone = (delta: number): GroupImpact[] => COLECTIVOS.map(id => ({ target: { kind: 'colectivo', id }, delta }));

/** Signals for the UI after a tick. */
export interface LleidaSignals {
  fogStarted?: boolean;
  fogEnded?: boolean;
  aplecStarted?: boolean;
  newspaper?: boolean;
  ending?: boolean;
}

/** Applies bounded group effects through the civic rules (clamped to the AI limit). */
export type ApplyImpacts = (impacts: GroupImpact[], cause: string) => void;

export interface TickInput {
  /** Game seconds since the previous tick. */
  seconds: number;
  season: Season;
  population: number;
  random: () => number;
  impacts: ApplyImpacts;
}

export function tick(state: GameState, input: TickInput): LleidaSignals {
  const lleida = lleidaState(state);
  const signals: LleidaSignals = {};
  if (input.seconds <= 0) return signals;
  // Fog.
  if (lleida.fog) {
    lleida.fog.remaining -= input.seconds;
    if (lleida.fog.remaining <= 0) { endFog(state, input.impacts); signals.fogEnded = true; }
  } else {
    lleida.fogClock += input.seconds;
    if (lleida.fogClock >= RULES.fogCheckSeconds) {
      lleida.fogClock = 0;
      if (input.random() < RULES.fogChance[input.season]) { startFog(state, input.impacts); signals.fogStarted = true; }
    }
  }
  // Aplec del Caragol: once, when the city is big enough.
  if (lleida.aplec === 'pending' && input.population >= RULES.aplecPopulation) signals.aplecStarted = startAplec(state);
  // A new front page every few days (the first one on day 1).
  const day = state.time.day;
  if (day >= 1 && day - lleida.newspaperDay >= RULES.newspaperEveryDays) { lleida.newspaperDay = day; signals.newspaper = true; }
  // Secret ending.
  if (!lleida.ending && state.indicators.coexistence >= RULES.endingCoexistence && input.population >= RULES.endingPopulation) {
    reachEnding(state);
    signals.ending = true;
  }
  return signals;
}

/** The Aplec del Caragol starts: the city cashes the visitors' spending and the mayor must decide. False when it is already open. */
export function startAplec(state: GameState): boolean {
  const lleida = lleidaState(state);
  if (lleida.aplec === 'decision') return false;
  lleida.aplec = 'decision';
  state.money += RULES.aplecIncome;
  return true;
}

/** The "Lleida t'estima" ending is reached (once per game; a presenter may show it again). */
export function reachEnding(state: GameState): void {
  const lleida = lleidaState(state);
  lleida.ending = true;
  award(lleida, 'lleida_testima');
}

/** Presentation only: Lo Marraco wakes up early (its rest after the last visit is skipped). */
export function wakeMarraco(state: GameState): void {
  lleidaState(state).marracoDay = Math.min(lleidaState(state).marracoDay, state.time.day);
}

export function startFog(state: GameState, impacts: ApplyImpacts): void {
  const lleida = lleidaState(state);
  if (lleida.fog) return;
  lleida.fog = { remaining: RULES.fogSeconds, blows: 0, lamps: false };
  state.incomeModifiers ??= [];
  state.incomeModifiers.push({ id: 'boira', ratio: RULES.fogIncomeRatio, untilDay: state.time.day + 1, untilPeriod: state.time.period });
  impacts(everyone(RULES.fogMood), 'Boira extrema a Lleida');
}

export function endFog(state: GameState, impacts: ApplyImpacts): void {
  const lleida = lleidaState(state);
  if (!lleida.fog) return;
  lleida.fog = null;
  lleida.fogClock = 0;
  state.incomeModifiers = (state.incomeModifiers ?? []).filter(modifier => modifier.id !== 'boira');
  impacts(everyone(-RULES.fogMood), 'La boira s’aixeca');
}

/** One click on "Bufar la boira"; true when the fog is gone. */
export function blowFog(state: GameState, impacts: ApplyImpacts): boolean {
  const fog = lleidaState(state).fog;
  if (!fog) return true;
  fog.blows += 1;
  if (fog.blows < RULES.blowsToClear) return false;
  endFog(state, impacts);
  award(lleidaState(state), 'bufador');
  return true;
}

/** Pay for extra street lamps: the fog thins at once and lifts in a few seconds. Returns a reason when it cannot. */
export function lightFog(state: GameState): string | null {
  const fog = lleidaState(state).fog;
  if (!fog) return 'Ja no hi ha boira.';
  if (fog.lamps) return 'Les faroles ja estan enceses.';
  if (state.money < RULES.lampsCost) return 'No hi ha prou diners per a les faroles.';
  state.money -= RULES.lampsCost;
  fog.lamps = true;
  fog.remaining = Math.min(fog.remaining, RULES.lampsSeconds);
  return null;
}

/** 0–1 visual thickness (fades in and out over the first and last seconds). */
export function fogAmount(state: GameState): number {
  const fog = lleidaState(state).fog;
  if (!fog) return 0;
  const elapsed = RULES.fogSeconds - fog.remaining;
  const base = Math.max(0, Math.min(1, 0.15 + elapsed / 6, fog.remaining / 8));
  return (fog.lamps ? base * 0.55 : base) * (1 - Math.min(0.7, fog.blows / RULES.blowsToClear));
}

/** Open civic complaints: incidents, unanswered petitions and protests. */
export function complaints(state: GameState): number {
  return state.incidents.length + state.petitions.filter(petition => !petition.addressed).length + state.protests.length;
}

/** Why Lo Marraco cannot come now (null = it can). */
export function marracoReason(state: GameState): string | null {
  const lleida = lleidaState(state);
  if (state.time.day < lleida.marracoDay) return `Lo Marraco descansa fins al dia ${lleida.marracoDay + 1}.`;
  const count = complaints(state);
  if (count < RULES.marracoComplaints) return `Encara no hi ha prou queixes veïnals (${count}/${RULES.marracoComplaints}).`;
  if (!state.incidents.length) return 'No hi ha incivisme per espantar: aquestes queixes s’han de resoldre parlant.';
  return null;
}

/** Lo Marraco crosses the map: the uncivil behaviour (open incidents) runs away. Returns how many. */
export function summonMarraco(state: GameState, impacts: ApplyImpacts): number {
  if (marracoReason(state)) return 0;
  const lleida = lleidaState(state);
  const scared = state.incidents.length;
  state.incidents = [];
  lleida.marracoDay = state.time.day + RULES.marracoCooldownDays;
  impacts(everyone(1), 'Lo Marraco ha passejat per la ciutat');
  award(lleida, 'marraco');
  return scared;
}

export type AplecChoice = 'ban' | 'bins' | 'nothing';

/** The Aplec decision; returns a reason when it cannot be applied. */
export function decideAplec(state: GameState, choice: AplecChoice, impacts: ApplyImpacts): string | null {
  const lleida = lleidaState(state);
  if (lleida.aplec !== 'decision') return 'Ara no hi ha cap Aplec per decidir.';
  if (choice === 'bins') {
    if (state.money < RULES.binsCost) return 'No hi ha prou diners per als contenidors.';
    state.money -= RULES.binsCost;
    impacts(everyone(2), 'Aplec del Caragol ben organitzat');
    award(lleida, 'caragol_dor');
  } else if (choice === 'ban') {
    impacts([
      { target: { kind: 'colectivo', id: 'joves' }, delta: -3 },
      { target: { kind: 'colectivo', id: 'comerciants' }, delta: -3 },
      { target: { kind: 'colectivo', id: 'estudiants' }, delta: -2 },
      { target: { kind: 'colectivo', id: 'gent_gran' }, delta: 2 },
    ], 'Aplec del Caragol prohibit');
  } else {
    impacts([
      { target: { kind: 'colectivo', id: 'comerciants' }, delta: 3 },
      { target: { kind: 'colectivo', id: 'gent_gran' }, delta: -3 },
      { target: { kind: 'colectivo', id: 'families' }, delta: -2 },
    ], 'Aplec del Caragol sense contenidors');
  }
  lleida.aplec = 'done';
  return null;
}

export const ACHIEVEMENTS: Record<string, string> = {
  marraco: 'Domador del Marraco',
  bufador: 'Bufador oficial de boira',
  caragol_dor: "Caragol d'Or de la Paeria",
  lleida_testima: "Lleida t'estima",
};

function award(lleida: LleidaState, id: string): void {
  if (!lleida.achievements.includes(id)) lleida.achievements.push(id);
}
