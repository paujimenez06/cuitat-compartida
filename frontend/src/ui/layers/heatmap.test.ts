import { describe, expect, it } from 'vitest';
import { heatColor, heatPixels, localizedMask, BETTER_RGB, WORSE_RGB } from '../../render/overlays';
import { map } from '../../config';

describe('localized heatmap', () => {
  it('masks a radius-three park on a 20×20 map and fades to zero at radius + 2', () => {
    const mask = localizedMask(20, 20, [{ x: 10, y: 10 }], 3);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      const distance = Math.hypot(x - 10, y - 10);
      if (distance >= 5) expect(mask[y * 20 + x]).toBe(0);
      else expect(mask[y * 20 + x]).toBeGreaterThan(0);
    }
    expect(mask[10 * 20 + 13]).toBe(1);
    expect(mask[10 * 20 + 14]).toBeCloseTo(0.5);
    expect(localizedMask(20, 20, [], 3).every(v => v === 0)).toBe(true);
  });
  it('unites multiple affected centers without illuminating unrelated cells', () => {
    const mask = localizedMask(20, 20, [{ x: 2, y: 2 }, { x: 17, y: 17 }], 1);
    expect(mask[2 * 20 + 2]).toBe(1);
    expect(mask[17 * 20 + 17]).toBe(1);
    expect(mask[10 * 20 + 10]).toBe(0);
  });
  it('uses exactly blue/orange differences, with an invisible neutral midpoint', () => {
    expect(heatColor(10, true).slice(0, 3)).toEqual(BETTER_RGB);
    expect(heatColor(-10, true).slice(0, 3)).toEqual(WORSE_RGB);
    expect(heatColor(0, true)[3]).toBe(0);
    expect(heatColor(NaN, true)[3]).toBe(0);
    for (const v of [-100, -1, 0, 1, 100]) {
      const rgb = heatColor(v, true).slice(0, 3);
      expect(rgb).not.toEqual([255, 0, 0]);
      expect(rgb).not.toEqual([0, 255, 0]);
    }
  });
  it('has a sequential cividis ramp with increasing luminance', () => {
    const brightness = (v: number) => heatColor(v).slice(0, 3).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    for (let v = 1; v <= 100; v++) expect(brightness(v)).toBeGreaterThan(brightness(v - 1));
  });
  it('applies mask to alpha without turning zero-valued sequential cells into transparent pixels; water remains clear', () => {
    const terrain = { ...map, width: 3, height: 1, tiles: ['grass', 'grass', 'water'] as typeof map.tiles };
    const heat = { layer: 'noise' as const, perspective: null, width: 3, height: 1, values: [0, 50, 80] };
    expect(Array.from(heatPixels({ ...heat, mask: [1, 0, 1] }, terrain)).filter((_, i) => i % 4 === 3)).toEqual([220, 0, 0]);
    expect(heatPixels(heat, terrain)[7]).toBe(220); // Manual selection covers the whole city.
  });
});
