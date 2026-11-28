import { events as defaultEvents } from '../config';
import { COLECTIVOS, type ColectivoDeltas, type FestivalEvent, type FestivalPreparation, type Franja, type GameState } from '../core/contracts';
import { defaultConfig, type EngineConfig } from './state';

/**
 * Task 019: the game calendar. Day 0 is 1 May (a Monday, as in a year where 1 May falls on Monday,
 * so `dayOfWeek = day % 7` still holds). One day lasts `balance.time.daySeconds` (4 min at ×1).
 */

const MONTHS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
export const WEEKDAYS = ['Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte', 'Diumenge'];
/** A calendar year whose 1 May is a Monday; it only places dates, it is never shown. */
const BASE_YEAR = 2023;
const DAY_MS = 86_400_000;

export const eventsOf = (config: EngineConfig = defaultConfig): readonly FestivalEvent[] => config.events ?? defaultEvents;

function startDate(config: EngineConfig): number {
  const calendar = config.balance.calendar;
  return Date.UTC(BASE_YEAR, calendar.startMonth - 1, calendar.startDay);
}

/** Calendar date of a game day. */
export function dateOf(day: number, config: EngineConfig = defaultConfig): { month: number; day: number } {
  const date = new Date(startDate(config) + Math.floor(day) * DAY_MS);
  return { month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** "Dimarts, 9 de maig" (with "d'" before a vowel: "d'abril"). */
export function formatDate(day: number, config: EngineConfig = defaultConfig): string {
  const date = dateOf(day, config);
  const month = MONTHS[date.month - 1];
  const weekday = WEEKDAYS[((Math.floor(day) % 7) + 7) % 7];
  return `${weekday}, ${date.day} ${/^[aeiouà]/.test(month) ? `d’${month}` : `de ${month}`}`;
}

/** Game day on which a festival starts (it can be negative if it was before the start date). */
export function festivalStartDay(event: FestivalEvent, config: EngineConfig = defaultConfig): number {
  return Math.round((Date.UTC(BASE_YEAR, event.month - 1, event.day) - startDate(config)) / DAY_MS);
}

export interface FestivalStatus {
  /** Festival happening today, and which of its days (1…durationDays). */
  active: FestivalEvent | null;
  activeDay: number;
  /** Next festival that has not started yet, and whole days until it starts. */
  next: FestivalEvent | null;
  daysUntil: number;
  /** Festival whose preparations can be bought now (active, or next within `preparationDays`). */
  preparing: FestivalEvent | null;
}

export function festivalStatus(state: GameState, config: EngineConfig = defaultConfig): FestivalStatus {
  const today = state.time.day;
  let active: FestivalEvent | null = null, activeDay = 0, next: FestivalEvent | null = null, daysUntil = Infinity;
  for (const event of eventsOf(config)) {
    const start = festivalStartDay(event, config);
    if (today >= start && today < start + event.durationDays) { active = event; activeDay = today - start + 1; }
    else if (start > today && start - today < daysUntil) { next = event; daysUntil = start - today; }
  }
  const preparing = active ?? (next && daysUntil <= config.balance.calendar.preparationDays ? next : null);
  return { active, activeDay, next, daysUntil, preparing };
}

/** Preparations bought for this festival. */
export function boughtPreparations(state: GameState, event: FestivalEvent | null): FestivalPreparation[] {
  if (!event) return [];
  const bought = new Set(state.preparations ?? []);
  return event.preparations.filter(preparation => bought.has(preparation.id));
}

/** Layer changes of the active festival and its preparations, as point sources (centre + radius). */
export function festivalLayerSources(state: GameState, period: Franja, config: EngineConfig = defaultConfig) {
  const { active } = festivalStatus(state, config);
  if (!active) return [];
  return [...active.effects.layers, ...boughtPreparations(state, active).flatMap(preparation => preparation.effects.layers)]
    .filter(effect => effect.periods.includes(period))
    .map(effect => ({ layer: effect.layer, delta: effect.delta, center: active.center, radius: active.radius }));
}

/** Group satisfaction deltas while a festival lasts (festival + bought preparations). */
export function festivalGroupDeltas(state: GameState, config: EngineConfig = defaultConfig): ColectivoDeltas {
  const { active } = festivalStatus(state, config);
  const result: ColectivoDeltas = {};
  if (!active) return result;
  for (const deltas of [active.effects.groupDeltas, ...boughtPreparations(state, active).map(preparation => preparation.effects.groupDeltas)])
    for (const id of COLECTIVOS) if (deltas[id]) result[id] = (result[id] ?? 0) + deltas[id]!;
  return result;
}

export function commerceMultiplier(state: GameState, config: EngineConfig = defaultConfig): number {
  return festivalStatus(state, config).active?.effects.commerceIncomeMultiplier ?? 1;
}

/** More people in the streets during a festival (multiplies the visible agent budget, still capped). */
export function visitorsMultiplier(state: GameState, config: EngineConfig = defaultConfig): number {
  return festivalStatus(state, config).active?.effects.visitorsMultiplier ?? 1;
}

/** Buy a preparation of the festival being prepared. Returns it, or null (not available, bought or no money). */
export function buyPreparation(state: GameState, id: string, config: EngineConfig = defaultConfig): FestivalPreparation | null {
  const event = festivalStatus(state, config).preparing;
  const preparation = event?.preparations.find(entry => entry.id === id);
  if (!event || !preparation || state.preparations?.includes(id) || state.money < preparation.cost) return null;
  state.money -= preparation.cost;
  (state.preparations ??= []).push(id);
  let sequence = state.decisions.length + 1;
  while (state.decisions.some(decision => decision.id === `preparation-${sequence}`)) sequence++;
  state.decisions.push({ id: `preparation-${sequence}`, day: state.time.day, kind: 'buyPreparation',
    summary: `${event.name}: ${preparation.name}`, impacts: [] });
  return preparation;
}

/** Forget preparations of festivals that are over (called every morning). */
export function expirePreparations(state: GameState, config: EngineConfig = defaultConfig): void {
  const { preparing } = festivalStatus(state, config);
  const keep = new Set(preparing?.preparations.map(preparation => preparation.id) ?? []);
  state.preparations = (state.preparations ?? []).filter(id => keep.has(id));
}

/** Game seconds from now until the start (morning) of `day`. */
export function secondsUntilDay(state: GameState, day: number, config: EngineConfig = defaultConfig): number {
  return Math.max(0, (day - state.time.day - state.time.dayProgress) * config.balance.time.daySeconds);
}
