/** @vitest-environment happy-dom */
// Task 029: WCAG 2.2 AA checks that can run without a real browser.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { map } from '../../config';
import { EventBus } from '../../core/events';
import { createGame, defaultConfig } from '../../engine';
import { GameUI } from '../GameUI';
import type { UIActions } from '../shared';
import { ACCESSIBLE_MODE, A11Y_KEY, applyA11y, loadA11y, reducedMotion } from './a11y';

type RGB = [number, number, number];
const hex = (value: string): RGB => { const h = value.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB; };
const rgba = (value: string): [number, number, number, number] => { const p = value.match(/[\d.]+/g)!.map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
const luminance = (rgb: RGB): number => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
const contrast = (a: RGB, b: RGB): number => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let tokensCss = '';
beforeAll(async () => {
  const fs: { readFileSync(path: string, encoding: string): string } = await import(/* @vite-ignore */ 'node:fs' as string);
  tokensCss = fs.readFileSync('src/ui/styles/tokens.css', 'utf8');
});
const token = (name: string): string => tokensCss.match(new RegExp(`--${name}:\\s*([^;]+);`))![1].trim();
const actions = (): UIActions => ({ speed: vi.fn(), save: vi.fn(), reset: vi.fn(), quality: vi.fn(), cancel: vi.fn(), policy: vi.fn(),
  mandate: vi.fn(), addBusStop: vi.fn(), createBus: vi.fn(), removeBus: vi.fn(), walk: vi.fn(), undo: vi.fn() });

afterEach(() => { document.body.replaceChildren(); localStorage.clear(); for (const name of ['data-a11y-text', 'data-a11y-contrast', 'data-a11y-motion', 'style']) document.documentElement.removeAttribute(name); });

describe('contrast of the design tokens (1.4.3)', () => {
  // The translucent glass over the lightest and the darkest map colours it can sit on.
  const backgrounds = (): Record<string, RGB> => {
    const [r, g, b, a] = rgba(token('ui-glass'));
    const over = (base: RGB): RGB => [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)].map(Math.round) as RGB;
    return { 'glass on light map': over([233, 230, 200]), 'glass on dark map': over([20, 37, 57]) };
  };
  it('text tokens on the glass ≥ 4.5:1 (ui-text, ui-muted, ui-better-text, ui-worse-text)', () => {
    for (const name of ['ui-text', 'ui-muted', 'ui-better-text', 'ui-worse-text'])
      for (const [where, background] of Object.entries(backgrounds()))
        expect(contrast(hex(token(name)), background), `${name} on ${where}`).toBeGreaterThanOrEqual(4.5);
  });
  it('white text on the accent (active speed, active tool, Confirmar) ≥ 4.5:1', () => {
    expect(contrast([255, 255, 255], hex(token('ui-accent')))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('accessible names (4.1.2)', () => {
  it('no visible button is nameless in the bar, toolbar, menu, settings, help, layers, notices or forecast', () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(createGame(map, defaultConfig), { net: 0 }, {}, 0);
    const nameless = (): string[] => [...document.querySelectorAll<HTMLElement>('button, [role=button], [role=switch]')]
      .filter(node => !node.closest('[hidden]') && !(node.getAttribute('aria-label') || node.textContent)?.trim())
      .map(node => node.outerHTML.slice(0, 80));
    expect(nameless()).toEqual([]);
    document.querySelector<HTMLButtonElement>('[aria-label="Menú de partida"]')!.click();
    for (const entry of document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')) if (/Ajustos|Ajuda/.test(entry.textContent!)) entry.click();
    expect(document.querySelector('.a11y-settings')).not.toBeNull();
    expect(nameless()).toEqual([]);
    ui.toggleLayers(); expect(nameless()).toEqual([]);
    ui.showNotices(); expect(nameless()).toEqual([]);
    ui.showDecision({ title: 'Terrassa', detail: '1 casella · 200 €', reason: null, confirm: vi.fn(), forecast: { byGroup: {}, byProtagonist: { montse: -2 } } });
    expect(nameless()).toEqual([]);
    ui.destroy();
  });
});

describe('Ajustos → Accessibilitat', () => {
  it('"Mode accessible" turns on 130 % text, high contrast and reduced motion, and survives a reload', () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(createGame(map, defaultConfig), { net: 0 }, {}, 0);
    document.querySelector<HTMLButtonElement>('[aria-label="Menú de partida"]')!.click();
    [...document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')].find(entry => /Ajustos/.test(entry.textContent!))!.click();
    document.querySelector<HTMLButtonElement>('.a11y-mode')!.click();
    const root = document.documentElement;
    expect(root.dataset.a11yText).toBe('130');
    expect(root.hasAttribute('data-a11y-contrast')).toBe(true);
    expect(root.hasAttribute('data-a11y-motion')).toBe(true);
    expect(reducedMotion()).toBe(true);
    expect(JSON.parse(localStorage.getItem(A11Y_KEY)!)).toEqual(ACCESSIBLE_MODE);
    ui.destroy();
    // "Reload": a fresh document root picks the saved settings up.
    for (const name of ['data-a11y-text', 'data-a11y-contrast', 'data-a11y-motion']) root.removeAttribute(name);
    applyA11y(loadA11y());
    expect(root.dataset.a11yText).toBe('130');
    expect(document.querySelector('.a11y-mode')).toBeNull();
  });

  it('ignores broken saved data', () => {
    localStorage.setItem(A11Y_KEY, '{"text":999,"contrast":"yes"');
    expect(loadA11y()).toEqual({ text: 100, contrast: false, motion: false });
  });
});

describe('keyboard (2.4.3)', () => {
  it('closing a panel gives the focus back to the button that opened it', () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(createGame(map, defaultConfig), { net: 0 }, {}, 0);
    const opener = document.querySelector<HTMLButtonElement>('[aria-label="Menú de partida"]')!;
    opener.focus(); opener.click();
    document.querySelector<HTMLButtonElement>('.game-sheet:not([hidden]) .game-close')!.focus();
    ui.closeAll();
    expect(document.activeElement).toBe(opener);
    ui.destroy();
  });
});
