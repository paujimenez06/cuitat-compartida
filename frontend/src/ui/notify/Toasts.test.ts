/** @vitest-environment happy-dom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toasts } from './Toasts';
import { map } from '../../config';
import { EventBus } from '../../core/events';
import { createGame, defaultConfig } from '../../engine';
import { GameUI } from '../GameUI';
import type { UIActions } from '../shared';

const instances: Toasts[] = [];
let media: MediaQueryList;
const make = (callback = vi.fn()) => {
  const toasts = new Toasts(4000, callback); instances.push(toasts); document.body.append(toasts.root); return toasts;
};
const entries = (toasts: Toasts) => [...toasts.root.querySelectorAll<HTMLElement>('[role=status]')];
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(0);
  media = Object.assign(new EventTarget(), { matches: false, media: '(max-width: 900px)' }) as unknown as MediaQueryList;
  vi.stubGlobal('matchMedia', vi.fn(() => media));
});
afterEach(() => { instances.splice(0).forEach(toasts => toasts.destroy()); document.body.replaceChildren(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('Toasts view', () => {
  it('shows two desktop notices, one mobile notice and reacts to viewport changes', () => {
    const toasts = make(); toasts.push('One'); toasts.push('Two'); expect(entries(toasts)).toHaveLength(2);
    Object.assign(media, { matches: true }); media.dispatchEvent(new Event('change')); expect(entries(toasts)).toHaveLength(1);
    Object.assign(media, { matches: false }); media.dispatchEvent(new Event('change')); expect(entries(toasts)).toHaveLength(2);
  });
  it('uses polite statuses, assertive conflicts, warning icons and a conflict callback', () => {
    const openNotices = vi.fn(); const toasts = make(openNotices);
    toasts.push('Mission', { priority: 'reward' }); toasts.push('Nou conflicte', { priority: 'conflict' });
    const [reward, conflict] = entries(toasts);
    expect(reward.getAttribute('aria-live')).toBe('polite'); expect(conflict.getAttribute('aria-live')).toBe('assertive');
    expect(conflict.querySelector('.game-toast-icon')!.textContent).toContain('⚠');
    expect(conflict.querySelector('button')!.getAttribute('aria-label')).toContain('Obrir avisos');
    conflict.querySelector('button')!.click(); expect(openNotices).toHaveBeenCalledOnce(); expect(entries(toasts)).toHaveLength(1);
    reward.querySelector('button')!.click(); expect(openNotices).toHaveBeenCalledOnce(); expect(entries(toasts)).toHaveLength(0);
  });
  it('keeps a reward visible for 4000 ms while three construction notices queue up', () => {
    const toasts = make(); toasts.push('✓ Missió feta', { priority: 'reward' });
    vi.advanceTimersByTime(500); for (let i = 0; i < 3; i++) toasts.push(`Construcció ${i}`);
    const reward = entries(toasts)[0]; vi.advanceTimersByTime(3499); expect(entries(toasts)).toContain(reward);
    vi.advanceTimersByTime(1); expect(entries(toasts)).not.toContain(reward);
  });
  it('renders ×2 without replacing the notice node and safely renders user text', () => {
    const toasts = make(); toasts.push('<script>alert(1)</script>'); const original = entries(toasts)[0];
    toasts.push('<script>alert(1)</script>'); expect(entries(toasts)).toEqual([original]);
    expect(original.textContent).toContain(' ×2'); expect(original.querySelector('script')).toBeNull();
  });
  it('starts with one mobile slot and four-second deadlines', () => {
    Object.assign(media, { matches: true }); const toasts = make(); toasts.push('First'); toasts.push('Second');
    vi.advanceTimersByTime(3999); expect(toasts.root.textContent).toBe('First');
    vi.advanceTimersByTime(1); expect(toasts.root.textContent).toBe('Second');
    vi.advanceTimersByTime(4000); expect(toasts.root.classList.contains('visible')).toBe(false);
  });
  it('cleans up timers and responsive listeners', () => {
    const toasts = make(); toasts.push('One'); const remove = vi.spyOn(media, 'removeEventListener');
    toasts.destroy(); expect(remove).toHaveBeenCalledWith('change', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0); expect(toasts.root.isConnected).toBe(false);
    media.dispatchEvent(new Event('change')); toasts.push('Ignored'); expect(toasts.root.textContent).toBe('');
  });
});


it('wires a conflict notice to the game conflict panel and cancels the active tool', () => {
  const cancel = vi.fn();
  const actions: UIActions = { cancel, speed: vi.fn(), save: vi.fn(), reset: vi.fn(), quality: vi.fn(),
    policy: vi.fn(), mandate: vi.fn(), addBusStop: vi.fn(), createBus: vi.fn(), removeBus: vi.fn() };
  const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions);
  try {
    ui.update(createGame(map), { net: 0 }, {}, 0);
    ui.setPanelProvider('conflicts', body => { body.textContent = 'Conflicte de prova'; });
    ui.notify('Nou conflicte', { priority: 'conflict' });
    document.querySelector<HTMLButtonElement>('.game-toast-dismiss')!.click();
    expect(cancel).toHaveBeenCalledOnce();
    expect(document.querySelector<HTMLElement>('.game-sheet')!.hidden).toBe(false);
    expect(document.querySelector('.game-sheet')!.textContent).toContain('Conflicte de prova');
  } finally { ui.destroy(); }
});
