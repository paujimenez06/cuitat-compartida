/** @vitest-environment happy-dom */
// Task 030: feedback after deciding.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Building, MapMarker } from '../core/contracts';
import { Celebration, CELEBRATION_MS } from '../ui/notify/Celebration';
import { afterMarkers, coinMarkers, dailySummary, type DaySnapshot } from './feedback';

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('▲▼ after confirming (H14)', () => {
  it('keeps the forecast arrows with their own ids and drops problem icons', () => {
    const forecast: MapMarker[] = [
      { id: 'b1', cell: { x: 1, y: 1 }, text: '▼2', tone: 'down' },
      { id: 'p-montse', cell: { x: 2, y: 1 }, text: 'Montse ▼', tone: 'down' },
      { id: 'x', cell: { x: 3, y: 1 }, text: '🔊', tone: 'problem' },
    ];
    expect(afterMarkers(forecast).map(marker => marker.id)).toEqual(['after-b1', 'after-p-montse']);
    expect(afterMarkers(forecast)[1].text).toBe('Montse ▼');
  });
});

describe('coins', () => {
  const shop = (uid: string, occupancy = 3): Building => ({ uid, zone: 'commercial', occupancy, cell: { x: 1, y: 1 } } as Building);
  it('only open shops, never more than the maximum, deterministic with a fixed random', () => {
    const buildings = [...Array.from({ length: 60 }, (_, i) => shop(`s${i}`)), shop('closed', 0), { uid: 'h', zone: 'residential', occupancy: 2, cell: { x: 0, y: 0 } } as Building];
    let seed = 1; const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const coins = coinMarkers(buildings, random, 8);
    expect(coins.length).toBe(8);
    expect(coins.every(coin => coin.tone === 'coin' && coin.id !== 'coin-closed' && coin.id !== 'coin-h')).toBe(true);
    expect(coinMarkers([], Math.random)).toEqual([]);
  });
});

describe('Com ho estic fent? (D8)', () => {
  const day = (general: number, gentGran: number, joves: number, money: number): DaySnapshot =>
    ({ general, byGroup: { gent_gran: gentGran, joves }, money });
  it('names the biggest change, the group that moved most and the money, with no score', () => {
    const text = dailySummary(day(60, 60, 60, 5000), day(62, 55, 61, 6200));
    expect(text).toBe('Com ho estic fent? Des d’ahir: benestar general ▲ +2 · Gent gran ▼ −5 · +1.200 €.');
    expect(text).not.toMatch(/nota|punts|\/10|puntuació/i);
  });
  it('says it stays the same when nothing moves', () => {
    expect(dailySummary(day(60, 60, 60, 5000), day(60.2, 60.4, 60, 5000))).toBe('Com ho estic fent? Des d’ahir: el benestar general es manté.');
  });
});

describe('milestone celebration', () => {
  it('shows for under 2 s, never blocks clicks, and does nothing with reduced motion', () => {
    vi.useFakeTimers();
    const celebration = new Celebration(document.body);
    celebration.show('Vila', 'Nous elements i nous veïns');
    const node = document.querySelector<HTMLElement>('.cc-celebration')!;
    expect(node.textContent).toContain('Vila');
    expect(node.getAttribute('aria-hidden')).toBe('true');
    vi.advanceTimersByTime(CELEBRATION_MS + 1);
    expect(document.querySelector('.cc-celebration')).toBeNull();
    expect(CELEBRATION_MS).toBeLessThanOrEqual(2000);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    celebration.show('Ciutat', '');
    expect(document.querySelector('.cc-celebration')).toBeNull();
  });
});
