import { describe, expect, it } from 'vitest';
import type { GameState, MapData } from '../core/contracts';
import { contrastStretch } from '../render/overlays';
import { cityMask } from './perspectiveMask';

const map = { width: 5, height: 3, tiles: Array(15).fill('grass') } as unknown as MapData;

describe('perspective map', () => {
  it('tints built cells and one cell around them only', () => {
    const state = { roads: [{ cell: { x: 0, y: 0 } }], zones: [], buildings: [], items: [] } as unknown as GameState;
    const mask = cityMask(map, state);
    expect(mask[0]).toBe(1);
    expect(mask[1]).toBe(0.6);
    expect(mask[6]).toBe(0.6);
    expect(mask[4]).toBe(0);
  });
  it('stretches a narrow band of values over the masked cells', () => {
    const values = [64, 64.5, 65, 65.5, 66, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90];
    const mask = [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const scale = contrastStretch(values, map, { width: 5, height: 3, values, layer: null, perspective: null, mask });
    expect(scale(64)).toBe(0);
    expect(scale(66)).toBe(100);
    expect(scale(65)).toBeCloseTo(50);
  });
});
