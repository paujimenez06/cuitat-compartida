// Task 027 (D6, H12): game shortcuts and the small key help.
// Espai = pause/resume · 1/2/3 = ×1/×2/×4 · Esc = cancel tool and close panels · Ctrl/Cmd+Z = undo · L = layers.
// Nothing acts while typing in a text field, and browser shortcuts (Ctrl+R, Ctrl+W…) are left alone.
import type { Speed } from '../core/contracts';
import { isTypingTarget } from '../render/cameraKeys';
import './shortcuts.css';

export type ShortcutAction =
  | { kind: 'pause' }
  | { kind: 'speed'; speed: 1 | 2 | 4 }
  | { kind: 'cancel' }
  | { kind: 'undo' }
  | { kind: 'layers' };

export interface KeyLike { key: string; code: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }

const SPEEDS: Record<string, 1 | 2 | 4> = { Digit1: 1, Digit2: 2, Digit3: 4, Numpad1: 1, Numpad2: 2, Numpad3: 4 };

/** Pure mapping from a key press to a game action (null = not ours). */
export function shortcutFor(event: KeyLike, typing: boolean): ShortcutAction | null {
  if (typing) return null;
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'z') return { kind: 'undo' };
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.code === 'Space') return { kind: 'pause' };
  if (SPEEDS[event.code]) return { kind: 'speed', speed: SPEEDS[event.code] };
  if (event.key === 'Escape') return { kind: 'cancel' };
  if (event.code === 'KeyL') return { kind: 'layers' };
  return null;
}

export interface ShortcutHandlers {
  pause(): void;
  speed(speed: 1 | 2 | 4): void;
  cancel(): void;
  undo(): void;
  layers(): void;
}

/** Listen on `target`; returns the function that stops listening. */
export function installShortcuts(target: Window, handlers: ShortcutHandlers): () => void {
  const abort = new AbortController();
  target.addEventListener('keydown', event => {
    if (event.repeat && event.code !== 'Escape') return;
    const action = shortcutFor(event, isTypingTarget(event.target));
    if (!action) return;
    // Space would also "click" the focused button; Ctrl+Z would undo in the page.
    event.preventDefault();
    if (action.kind === 'speed') handlers.speed(action.speed);
    else handlers[action.kind]();
  }, { signal: abort.signal });
  return () => abort.abort();
}

/** What the game UI offers to the shortcuts (GameUI already has all of it). */
export interface ShortcutUI {
  readonly actions: { speed(speed: Speed): void; undo?(): void };
  closeAll(): void;
  toggleLayers(): void;
}

/**
 * Wire the shortcuts to the game. `speed()` reads the current speed so Espai can resume at the previous one;
 * `cancel()` is the app's "cancel the tool" (Esc also closes the panels and the category drawer).
 */
export function installGameShortcuts(target: Window, ui: ShortcutUI, speed: () => Speed, cancel: () => void): () => void {
  let resume: Speed = 1;
  const offKeys = installShortcuts(target, {
    pause: () => {
      const current = speed();
      if (current === 0) ui.actions.speed(resume);
      else { resume = current; ui.actions.speed(0); }
    },
    speed: value => ui.actions.speed(value),
    cancel: () => { cancel(); ui.closeAll(); },
    undo: () => ui.actions.undo?.(),
    layers: () => ui.toggleLayers(),
  });
  const offHelp = showKeyHelp(target);
  return () => { offKeys(); offHelp(); };
}

const KEY_HELP_STORAGE = 'ciutat-compartida:key-help';

/** Every control the keyboard offers, as shown in the panel: [key labels, key codes that light them, text]. */
export const KEY_ROWS: ReadonlyArray<readonly [string[], string[], string]> = [
  [['W', 'A', 'S', 'D'], ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'], 'moure (o fletxes)'],
  [['Q', 'E'], ['KeyQ', 'KeyE'], 'girar'],
  [['R', 'F'], ['KeyR', 'KeyF'], 'zoom'],
  [['T', 'G'], ['KeyT', 'KeyG'], 'altura (pujar / baixar)'],
  [['⇧'], ['ShiftLeft', 'ShiftRight'], 'més ràpid'],
  [['Espai'], ['Space'], 'pausa'],
  [['1', '2', '3'], ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'], 'velocitat'],
  [['L'], ['KeyL'], 'capes'],
  [['Esc'], ['Escape'], 'cancel·lar'],
  [['Ctrl', 'Z'], ['KeyZ'], 'desfer'],
];

/**
 * Controls panel, bottom right, on devices with a keyboard (fine pointer). It stays visible so the controls are
 * always clear; the player can fold it to a small "Controls" tab (remembered). The key being pressed lights up.
 * Phones get "Ajuda → gestos" instead (task 022).
 */
export function showKeyHelp(target: Window): () => void {
  const finePointer = typeof target.matchMedia === 'function' && target.matchMedia('(pointer: fine)').matches;
  if (!finePointer) return () => {};
  const doc = target.document;
  const help = doc.createElement('aside');
  help.className = 'key-help';
  help.setAttribute('aria-label', 'Controls del teclat');
  const head = doc.createElement('button');
  head.type = 'button';
  head.className = 'key-help-head';
  const rows = doc.createElement('div');
  rows.className = 'key-help-rows';
  rows.id = 'key-help-rows';
  head.setAttribute('aria-controls', rows.id);
  const keys = new Map<string, HTMLElement[]>();
  for (const [labels, codes, text] of KEY_ROWS) {
    const line = doc.createElement('div');
    const group: HTMLElement[] = [];
    for (const label of labels) { const kbd = doc.createElement('kbd'); kbd.textContent = label; line.append(kbd); group.push(kbd); }
    const span = doc.createElement('span'); span.textContent = text; line.append(span);
    rows.append(line);
    // Each key lights its own cap when there is one per code (W A S D, Q E…), otherwise the whole group.
    codes.forEach((code, i) => keys.set(code, labels.length > 1 && i < labels.length && codes.length === labels.length ? [group[i]] : group));
    if (labels[0] === 'W') ['KeyW', 'KeyA', 'KeyS', 'KeyD'].forEach((code, i) => keys.set(code, [group[i]]));
  }
  let folded = false;
  // Small screens start folded (the map needs the room) unless the player opened it before.
  try {
    const saved = target.localStorage?.getItem(KEY_HELP_STORAGE);
    folded = saved ? saved === 'folded' : target.innerWidth < 900 || target.innerHeight < 560;
  } catch { /* storage blocked */ }
  const render = () => {
    help.classList.toggle('is-folded', folded);
    head.textContent = folded ? '⌨ Controls' : '⌨ Controls  –';
    head.setAttribute('aria-expanded', String(!folded));
    head.title = folded ? 'Mostrar els controls del teclat' : 'Amagar els controls del teclat';
  };
  head.addEventListener('click', () => {
    folded = !folded;
    try { target.localStorage?.setItem(KEY_HELP_STORAGE, folded ? 'folded' : 'open'); } catch { /* storage blocked */ }
    render();
  });
  render();
  help.append(head, rows);
  doc.body.append(help);
  const abort = new AbortController();
  const light = (event: KeyboardEvent, on: boolean) => {
    if (on && isTypingTarget(event.target)) return;
    for (const kbd of keys.get(event.code) ?? []) kbd.classList.toggle('is-down', on);
  };
  target.addEventListener('keydown', event => light(event, true), { signal: abort.signal });
  target.addEventListener('keyup', event => light(event, false), { signal: abort.signal });
  target.addEventListener('blur', () => help.querySelectorAll('.is-down').forEach(kbd => kbd.classList.remove('is-down')), { signal: abort.signal });
  return () => { abort.abort(); help.remove(); };
}
