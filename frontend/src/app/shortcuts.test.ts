/** @vitest-environment happy-dom */
// Task 027: game shortcuts and key help.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Speed } from '../core/contracts';
import { SHOW_KEY_HELP_EVENT, installGameShortcuts, shortcutFor, showKeyHelp, type KeyLike } from './shortcuts';

const key = (code: string, key = '', extra: Partial<KeyLike> = {}): KeyLike =>
  ({ code, key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra });
const fine = (matches: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches && query.includes('fine'), media: query,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }));

afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('shortcutFor', () => {
  it('maps every game key', () => {
    expect(shortcutFor(key('Space', ' '), false)).toEqual({ kind: 'pause' });
    expect(shortcutFor(key('Digit1', '1'), false)).toEqual({ kind: 'speed', speed: 1 });
    expect(shortcutFor(key('Digit2', '2'), false)).toEqual({ kind: 'speed', speed: 2 });
    expect(shortcutFor(key('Digit3', '3'), false)).toEqual({ kind: 'speed', speed: 4 });
    expect(shortcutFor(key('Escape', 'Escape'), false)).toEqual({ kind: 'cancel' });
    expect(shortcutFor(key('KeyL', 'l'), false)).toEqual({ kind: 'layers' });
    expect(shortcutFor(key('KeyZ', 'z', { ctrlKey: true }), false)).toEqual({ kind: 'undo' });
    expect(shortcutFor(key('KeyZ', 'z', { metaKey: true }), false)).toEqual({ kind: 'undo' });
  });

  it('does nothing while typing', () => {
    for (const event of [key('Space', ' '), key('Digit1', '1'), key('Escape', 'Escape'), key('KeyL', 'l'), key('KeyZ', 'z', { ctrlKey: true })])
      expect(shortcutFor(event, true)).toBeNull();
  });

  it('leaves browser shortcuts alone', () => {
    expect(shortcutFor(key('KeyR', 'r', { ctrlKey: true }), false)).toBeNull();
    expect(shortcutFor(key('KeyW', 'w', { metaKey: true }), false)).toBeNull();
    expect(shortcutFor(key('KeyZ', 'Z', { ctrlKey: true, shiftKey: true }), false)).toBeNull(); // redo
    expect(shortcutFor(key('Digit1', '1', { altKey: true }), false)).toBeNull();
  });
});

describe('installGameShortcuts', () => {
  const setup = () => {
    let speed: Speed = 2;
    const ui = { actions: { speed: vi.fn((value: Speed) => { speed = value; }), undo: vi.fn() }, closeAll: vi.fn(), toggleLayers: vi.fn() };
    const cancel = vi.fn();
    const off = installGameShortcuts(window, ui, () => speed, cancel);
    const press = (code: string, keyName = '', init: KeyboardEventInit = {}, target: EventTarget = window) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { code, key: keyName, bubbles: true, ...init }));
    return { ui, cancel, off, press, speed: () => speed };
  };

  it('Espai pauses and resumes at the previous speed; Esc cancels and closes; L toggles layers; Ctrl+Z undoes', () => {
    fine(false);
    const { ui, cancel, press, speed, off } = setup();
    press('Space', ' '); expect(speed()).toBe(0);
    press('Space', ' '); expect(speed()).toBe(2);
    press('Digit3', '3'); expect(speed()).toBe(4);
    press('Escape', 'Escape'); expect(cancel).toHaveBeenCalledOnce(); expect(ui.closeAll).toHaveBeenCalledOnce();
    press('KeyL', 'l'); expect(ui.toggleLayers).toHaveBeenCalledOnce();
    press('KeyZ', 'z', { ctrlKey: true }); expect(ui.actions.undo).toHaveBeenCalledOnce();
    off();
    press('KeyL', 'l'); expect(ui.toggleLayers).toHaveBeenCalledOnce();
  });

  it('keys typed in a text field do nothing', () => {
    fine(false);
    const { ui, press } = setup();
    const input = document.createElement('input'); document.body.append(input);
    press('Space', ' ', {}, input); press('KeyL', 'l', {}, input); press('Digit1', '1', {}, input);
    expect(ui.actions.speed).not.toHaveBeenCalled();
    expect(ui.toggleLayers).not.toHaveBeenCalled();
  });
});

describe('key help', () => {
  it('shows on PC only, stays visible, lights the pressed key and can be folded', () => {
    vi.useFakeTimers();
    fine(false);
    showKeyHelp(window);
    expect(document.querySelector('.key-help')).toBeNull();
    fine(true);
    const off = showKeyHelp(window);
    const help = document.querySelector('.key-help')!;
    expect(help.textContent).toContain('moure');
    expect(help.textContent).toContain('altura');
    vi.advanceTimersByTime(10 * 60_000);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));
    expect(document.querySelector('.key-help')).not.toBeNull();
    expect(help.querySelector('kbd.is-down')!.textContent).toBe('T');
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyT' }));
    expect(help.querySelector('kbd.is-down')).toBeNull();
    help.querySelector<HTMLButtonElement>('.key-help-head')!.click();
    expect(help.classList.contains('is-folded')).toBe(true);
    // × closes it completely; H brings it back, and so does Menú → Ajuda.
    help.querySelector<HTMLButtonElement>('.key-help-close')!.click();
    expect((help as HTMLElement).hidden).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
    expect((help as HTMLElement).hidden).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyH' }));
    expect((help as HTMLElement).hidden).toBe(true);
    window.dispatchEvent(new Event(SHOW_KEY_HELP_EVENT));
    expect((help as HTMLElement).hidden).toBe(false);
    off();
    expect(document.querySelector('.key-help')).toBeNull();
  });

  it('starts closed on small screens', () => {
    fine(true);
    localStorage.removeItem('ciutat-compartida:key-help');
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 700 });
    const off = showKeyHelp(window);
    expect((document.querySelector('.key-help') as HTMLElement).hidden).toBe(true);
    off();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  });
});
