// Task 029 (D7, JURAT E2): accessibility settings — text size, high contrast, reduced motion and a one-click
// "accessible mode". Saved on the device (localStorage "cc-a11y") and applied as attributes on <html>.

export type TextScale = 100 | 115 | 130;
export interface A11ySettings { text: TextScale; contrast: boolean; motion: boolean }

export const A11Y_KEY = 'cc-a11y';
export const DEFAULT_A11Y: A11ySettings = { text: 100, contrast: false, motion: false };
/** "Mode accessible": everything on at once (for the jury demo and for people who need it). */
export const ACCESSIBLE_MODE: A11ySettings = { text: 130, contrast: true, motion: true };

const store = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

export function loadA11y(): A11ySettings {
  try {
    const saved = JSON.parse(store()?.getItem(A11Y_KEY) ?? 'null') as Partial<A11ySettings> | null;
    const text = ([100, 115, 130] as const).find(value => value === saved?.text) ?? 100;
    return { text, contrast: saved?.contrast === true, motion: saved?.motion === true };
  } catch { return { ...DEFAULT_A11Y }; }
}

export function saveA11y(settings: A11ySettings): void {
  try { store()?.setItem(A11Y_KEY, JSON.stringify(settings)); } catch { /* private mode: applies for this session only */ }
}

/** Apply to the document: `data-a11y-text`, `data-a11y-contrast`, `data-a11y-motion` and the text scale variable. */
export function applyA11y(settings: A11ySettings, root: HTMLElement = document.documentElement): void {
  root.dataset.a11yText = String(settings.text);
  root.style.setProperty('--ui-text-scale', String(settings.text / 100));
  root.toggleAttribute('data-a11y-contrast', settings.contrast);
  root.toggleAttribute('data-a11y-motion', settings.motion);
}

export const isAccessibleMode = (settings: A11ySettings): boolean =>
  settings.text === ACCESSIBLE_MODE.text && settings.contrast && settings.motion;

/** Reduced motion from the system or from Ajustos. Components use this instead of matchMedia alone. */
export function reducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.hasAttribute('data-a11y-motion')) return true;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
