import { balance } from '../config';
import type { BalanceConfig, Franja, GameState, GameTime, Speed } from '../core/contracts';

export interface PeriodChange { previous: Franja; current: Franja; time: GameTime }
export interface TimeAdvance { gameSeconds: number; changes: PeriodChange[] }
interface PauseState { reasons: Set<string>; requestedSpeed: Speed }
// Modal ownership is runtime-only; saved GameState remains a plain contract object.
const pauses = new WeakMap<GameState, PauseState>();

export function isAutoPaused(state: GameState): boolean {
  return (pauses.get(state)?.reasons.size ?? 0) > 0;
}

export function setSpeed(state: GameState, speed: Speed): void {
  if (![0, 1, 2, 4].includes(speed)) throw new RangeError('Invalid speed');
  const pauseState = pauses.get(state);
  if (pauseState?.reasons.size) pauseState.requestedSpeed = speed;
  else state.time.speed = speed;
}

/**
 * Task 030 (D8, H13): lower the speed to at most `max` without pausing. A manual pause stays a pause, and while a
 * modal pause is active the speed to restore afterwards is lowered instead.
 */
export function slowDown(state: GameState, max: Speed): void {
  const pauseState = pauses.get(state);
  if (pauseState?.reasons.size) { if (pauseState.requestedSpeed > max) pauseState.requestedSpeed = max; }
  else if (state.time.speed > max) state.time.speed = max;
}

export function pause(state: GameState, reason: string): void {
  if (!reason) throw new Error('Pause reason is required');
  let pauseState = pauses.get(state);
  if (!pauseState) {
    pauseState = { reasons: new Set(), requestedSpeed: state.time.speed };
    pauses.set(state, pauseState);
  }
  pauseState.reasons.add(reason);
  state.time.speed = 0;
}

export function resume(state: GameState, reason: string): void {
  const pauseState = pauses.get(state);
  if (!pauseState || !pauseState.reasons.delete(reason)) return;
  if (!pauseState.reasons.size) {
    state.time.speed = pauseState.requestedSpeed;
    pauses.delete(state);
  }
}

export function secondsUntilPeriod(state: GameState, period: Franja, config = balance): number {
  const index = config.time.periods.indexOf(period);
  if (index < 0) throw new RangeError('Unknown period');
  let fraction = index / config.time.periods.length - state.time.dayProgress;
  if (fraction <= 0) fraction += 1;
  return fraction * config.time.daySeconds;
}

/** Integrate at each boundary, before notifying listeners; a listener can pause the remaining advance. */
export function advanceGameSeconds(
  state: GameState, gameSeconds: number, config: BalanceConfig = balance,
  onStep?: (seconds: number) => void, onPeriod?: (change: PeriodChange) => void | boolean,
): TimeAdvance {
  if (!Number.isFinite(gameSeconds) || gameSeconds < 0) throw new RangeError('Invalid elapsed time');
  if (!(config.time.daySeconds > 0) || !config.time.periods.length) throw new RangeError('Invalid day duration');
  const result: TimeAdvance = { gameSeconds: 0, changes: [] };
  const periods = config.time.periods;
  const duration = config.time.daySeconds;
  let remaining = gameSeconds;
  while (remaining > 0 && !isAutoPaused(state)) {
    const index = Math.min(periods.length - 1, Math.floor(state.time.dayProgress * periods.length));
    const boundary = (index + 1) / periods.length;
    const untilBoundary = (boundary - state.time.dayProgress) * duration;
    const step = Math.min(remaining, untilBoundary);
    onStep?.(step);
    result.gameSeconds += step;
    remaining = Math.max(0, remaining - step);
    // Snap sub-nanosecond rounding errors from repeated frame deltas to the boundary.
    if (untilBoundary - step > 1e-9) {
      state.time.dayProgress += step / duration;
    } else {
      const previous = state.time.period;
      if (index + 1 === periods.length) {
        state.time.day++;
        state.time.dayOfWeek = state.time.day % 7;
        state.time.dayProgress = 0;
      } else state.time.dayProgress = boundary;
      state.time.period = periods[(index + 1) % periods.length];
      const change = { previous, current: state.time.period, time: { ...state.time } };
      result.changes.push(change);
      if (onPeriod?.(change) === false) break;
    }
  }
  return result;
}

export function advance(state: GameState, realSeconds: number, config = balance): TimeAdvance {
  if (!Number.isFinite(realSeconds) || realSeconds < 0) throw new RangeError('Invalid elapsed time');
  return advanceGameSeconds(state, realSeconds * state.time.speed, config);
}

export function skipToPeriod(state: GameState, period: Franja, config = balance): TimeAdvance {
  return advanceGameSeconds(state, secondsUntilPeriod(state, period, config), config);
}
