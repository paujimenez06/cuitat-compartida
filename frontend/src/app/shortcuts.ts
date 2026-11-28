// Task 027 (D6, H12): game shortcuts and the small key help.
// Espai = pause/resume · 1/2/3 = ×1/×2/×4 · Esc = cancel tool and close panels · Ctrl/Cmd+Z = undo · L = layers.
// Nothing acts while typing in a text field, and browser shortcuts (Ctrl+R, Ctrl+W…) are left alone.
import type { Speed } from '../core/contracts';
import { CAMERA_CODES, isTypingTarget } from '../render/cameraKeys';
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

export const KEY_HELP_MS = 3 * 60_000;

/**
 * Small key reminder, bottom right, only on devices with a fine pointer (PC) and only for the first 3 minutes
 * or until the player moves the camera with the keyboard. Phones get "Ajuda → gestos" instead (task 022).
 */
export function showKeyHelp(target: Window, durationMs = KEY_HELP_MS): () => void {
  const finePointer = typeof target.matchMedia === 'function' && target.matchMedia('(pointer: fine)').matches;
  if (!finePointer) return () => {};
  const doc = target.document;
  const help = doc.createElement('aside');
  help.className = 'key-help';
  help.setAttribute('aria-label', 'Tecles de la càmera');
  const row = (keys: string[], text: string) => {
    const line = doc.createElement('div');
    for (const key of keys) { const kbd = doc.createElement('kbd'); kbd.textContent = key; line.append(kbd); }
    const label = doc.createElement('span'); label.textContent = text; line.append(label);
    return line;
  };
  help.append(row(['W', 'A', 'S', 'D'], 'moure'), row(['Q', 'E'], 'girar'), row(['R', 'F'], 'zoom'), row(['Espai'], 'pausa'));
  doc.body.append(help);
  const abort = new AbortController();
  const hide = () => { abort.abort(); clearTimeout(timer); help.remove(); };
  const timer = setTimeout(hide, durationMs);
  target.addEventListener('keydown', event => {
    if (CAMERA_CODES.has(event.code) && !event.code.startsWith('Shift') && !isTypingTarget(event.target)) hide();
  }, { signal: abort.signal });
  return hide;
}
