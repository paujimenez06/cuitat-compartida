import { describe, expect, it } from 'vitest';
import { UiRefresh } from './uiRefresh';

describe('UiRefresh (task 033)', () => {
  const setup = () => {
    let time = 0, updates = 0;
    const refresh = new UiRefresh(() => { updates++; }, 1000, () => time);
    return { refresh, advance: (ms: number) => { time += ms; }, updates: () => updates };
  };

  it('refreshes once in 60 frames (1 s) without player actions', () => {
    const { refresh, updates } = setup();
    refresh.tick(); // first frame shows the HUD
    expect(updates()).toBe(1);
    for (let frame = 1; frame < 60; frame++) refresh.tick(frame * 1000 / 60);
    expect(updates()).toBe(1);
    refresh.tick(60 * 1000 / 60); // 60 frames later = 1 s
    expect(updates()).toBe(2);
  });

  it('refreshes immediately after a player action and restarts the second', () => {
    const { refresh, advance, updates } = setup();
    refresh.tick();
    advance(300); refresh.now();
    expect(updates()).toBe(2);
    advance(800); refresh.tick();
    expect(updates()).toBe(2);
    advance(200); refresh.tick();
    expect(updates()).toBe(3);
  });

  it('reports calls and time spent', () => {
    let time = 0;
    const refresh = new UiRefresh(() => { time += 2; }, 1000, () => time);
    refresh.now(); refresh.now();
    expect(refresh.takeStats()).toEqual({ calls: 2, ms: 4 });
    expect(refresh.takeStats()).toEqual({ calls: 0, ms: 0 });
  });
});
