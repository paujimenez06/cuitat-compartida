/** @vitest-environment happy-dom */
import { afterEach, expect, it, vi } from 'vitest';
import { startGame, type GameSession } from '../../app';
import type { Cell } from '../../core/contracts';
import type { MaskedHeatmap } from '../../render/overlays';

const view = vi.hoisted(() => ({ heat: vi.fn(), tap: null as null | ((cell: Cell) => void) }));
vi.mock('../../render/ThreeView', () => ({
  ThreeView: class {
    constructor() {
      return new Proxy({
        setHeatmap: view.heat,
        onCellTap: (callback: (cell: Cell) => void) => { view.tap = callback; return () => {}; },
      }, { get: (target, key) => target[key as keyof typeof target] ?? (() => () => {}) });
    }
  },
}));

let game: GameSession | undefined;
afterEach(() => { game?.dispose(); game = undefined; document.body.replaceChildren(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('keeps automatic tool heat local and only enables full-city heat after a manual layer selection', () => {
  window.history.replaceState(null, '', '/?demo');
  document.body.innerHTML = '<div id="stage"></div><div id="ui"></div>';
  let frame: FrameRequestCallback = () => {};
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  game = startGame();
  game.engine.setSpeed(0);
  game.bus.emit('toolSelected', { itemId: 'terrace' });
  frame(0);
  expect(view.heat).toHaveBeenLastCalledWith(null);
  expect(document.querySelector<HTMLElement>('.game-legend')!.hidden).toBe(true);
  view.tap!({ x: 15, y: 23 });
  frame(0);
  const heat = view.heat.mock.calls.at(-1)![0] as MaskedHeatmap;
  expect(heat.diverging).toBe(true);
  expect(heat.mask).toHaveLength(heat.width * heat.height);
  expect(heat.mask![23 * heat.width + 15]).toBe(1);
  expect(heat.mask![0]).toBe(0);
  game.bus.emit('layerSelected', 'noise');
  frame(0);
  const manual = view.heat.mock.calls.at(-1)![0] as MaskedHeatmap;
  expect(manual.layer).toBe('noise');
  expect(manual.mask).toBeUndefined();
  expect(manual.diverging).toBeUndefined();
  game.bus.emit('toolSelected', { itemId: null });
  frame(0);
  expect(view.heat.mock.calls.at(-1)![0]?.layer).toBe('noise');
});
