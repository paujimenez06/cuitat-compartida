import { describe, expect, it } from 'vitest';
import { percentileFps } from './fps';

describe('percentileFps (task 033)', () => {
  it('returns the slow tail of the frame distribution', () => {
    const frames = [...Array(95).fill(1000 / 60), ...Array(5).fill(50)];
    expect(percentileFps(frames)).toBeCloseTo(60, 0);
    expect(percentileFps([...Array(90).fill(1000 / 60), ...Array(10).fill(50)])).toBeCloseTo(20, 0);
  });
  it('is 0 without frames', () => { expect(percentileFps([])).toBe(0); });
});
