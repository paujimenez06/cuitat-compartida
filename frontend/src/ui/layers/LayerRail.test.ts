/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LayerRail } from './LayerRail';
import { Legend } from './Legend';
import { EventBus } from '../../core/events';
import { map } from '../../config';
import { createGame, defaultConfig } from '../../engine';
import { GameUI } from '../GameUI';
import type { UIActions } from '../shared';

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });
const actions = (): UIActions => ({ speed: vi.fn(), save: vi.fn(), reset: vi.fn(), quality: vi.fn(), cancel: vi.fn(), policy: vi.fn(), mandate: vi.fn(), addBusStop: vi.fn(), createBus: vi.fn(), removeBus: vi.fn() });

describe('LayerRail and Legend', () => {
  it('starts folded, expands from the eye, exposes all layers and preserves the active selection', () => {
    const bus = new EventBus(), rail = new LayerRail(bus);
    document.body.append(rail.root);
    rail.update(createGame(map));
    expect(rail.isOpen()).toBe(false);
    const eye = rail.root.querySelector('button')!;
    eye.click();
    expect(rail.isOpen()).toBe(true);
    expect(eye.getAttribute('aria-expanded')).toBe('true');
    expect(rail.root.querySelectorAll('[data-layer]')).toHaveLength(8);
    const selected = vi.fn(); bus.on('layerSelected', selected);
    rail.root.querySelector<HTMLButtonElement>('[data-layer=noise]')!.click();
    expect(selected).toHaveBeenCalledWith('noise');
    rail.close(); rail.open();
    expect(rail.root.querySelector('[data-layer=noise]')!.getAttribute('aria-pressed')).toBe('true');
    rail.destroy();
  });
  it('switches exclusively between layers and group/protagonist perspectives', () => {
    const bus = new EventBus(), rail = new LayerRail(bus);
    rail.update(createGame(map));
    const perspective = vi.fn(), layer = vi.fn();
    bus.on('perspectiveSelected', perspective); bus.on('layerSelected', layer);
    const picker = rail.root.querySelector('select')!;
    picker.value = 'protagonist:montse'; picker.dispatchEvent(new Event('change'));
    expect(perspective).toHaveBeenCalledWith({ kind: 'protagonist', id: 'montse' });
    expect(layer).toHaveBeenLastCalledWith(null);
    rail.root.querySelector<HTMLButtonElement>('[data-layer=wealth]')!.click();
    expect(picker.value).toBe('');
    expect(perspective).toHaveBeenLastCalledWith(null);
    rail.destroy();
  });
  it('labels the scalar magnitude and the better/worse midpoint without relying on color', () => {
    const legend = new Legend();
    legend.set('Soroll', true);
    expect(legend.root.textContent).toContain('Menys→Més');
    expect(legend.root.dataset.scale).toBe('sequential');
    legend.set('Canvi · Soroll');
    expect(legend.root.textContent).toContain('▼ PitjorIgual▲ Millor');
    expect(legend.root.dataset.scale).toBe('difference');
    legend.set(null); expect(legend.root.hidden).toBe(true);
  });
  it('wires toggleLayers and closeAll to the left rail instead of the right panel', () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(createGame(map), { net: 0 }, {}, 0);
    ui.toggleLayers();
    expect(document.querySelector('.layer-rail')!.classList.contains('is-open')).toBe(true);
    expect(document.querySelector<HTMLElement>('.game-sheet')!.hidden).toBe(true);
    ui.closeAll();
    expect(document.querySelector('.layer-rail')!.classList.contains('is-open')).toBe(false);
    ui.destroy();
  });
  it('hides the mission while the legend occupies its slot and restores it when the legend clears', async () => {
    // Vitest stubs CSS imports; load the real stylesheet for this cascade assertion.
    const fs: { readFileSync(path: string, encoding: string): string } = await import(/* @vite-ignore */ 'node:fs' as string);
    const style = document.createElement('style'); style.textContent = fs.readFileSync('src/ui/layers/legend.css', 'utf8'); document.body.append(style);
    const shell = document.createElement('div'); shell.className = 'game-shell';
    const mission = document.createElement('aside'); mission.className = 'game-mission';
    const legend = new Legend();
    shell.append(mission, legend.root); document.body.append(shell);
    expect(getComputedStyle(mission).display).not.toBe('none');
    legend.set('Canvi · Soroll');
    expect(getComputedStyle(mission).display).toBe('none');
    expect(legend.root.closest('.game-sheet')).toBeNull();
    legend.set(null);
    expect(getComputedStyle(mission).display).not.toBe('none');
  });
  it('keeps the legend rectangle outside the mission and right-panel slots at 1280×720', async () => {
    // happy-dom has no layout engine: derive the fixed rectangles from the actual CSSOM.
    // Real getBoundingClientRect measurements are also checked in Chrome (see task report).
    const fs: { readFileSync(path: string, encoding: string): string } = await import(/* @vite-ignore */ 'node:fs' as string);
    const style = document.createElement('style');
    style.textContent = fs.readFileSync('src/ui/layers/legend.css', 'utf8') + fs.readFileSync('src/ui/panels/panels.css', 'utf8');
    document.body.append(style);
    const shell = document.createElement('div'); shell.className = 'game-shell layers-open';
    const mission = document.createElement('aside'); mission.className = 'game-mission';
    const panel = document.createElement('aside'); panel.className = 'game-sheet';
    const legend = new Legend(); shell.append(mission, legend.root, panel); document.body.append(shell);
    legend.set('Canvi · Soroll');
    const keyStyle = getComputedStyle(legend.root), panelStyle = getComputedStyle(panel);
    // Resolve the zero safe-area inset of the requested desktop viewport.
    const left = Number(keyStyle.left.match(/\+\s*(\d+)px/)?.[1] ?? parseFloat(keyStyle.left));
    const key = new DOMRect(left, parseFloat(keyStyle.top), parseFloat(keyStyle.width), 80);
    const right = new DOMRect(1280 - parseFloat(panelStyle.right) - parseFloat(panelStyle.width), parseFloat(panelStyle.top), parseFloat(panelStyle.width), 486);
    expect(key.width).toBeGreaterThan(0); expect(right.width).toBeGreaterThan(0);
    expect(key.right).toBeLessThan(right.left);
    expect(key.top).toBeGreaterThanOrEqual(44);
    expect(key.bottom).toBeLessThan(720);
    expect(getComputedStyle(mission).display).toBe('none');
    expect(mission.getBoundingClientRect().width).toBe(0);
  });
});
