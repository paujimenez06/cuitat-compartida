import { describe, expect, it } from 'vitest';
import protagonists from '../config/protagonists.json';
import type { AssemblyTurnRequest, Protagonist } from '../core/contracts';
import { localTurn } from './assembly';

const people = ((protagonists as unknown as { protagonists?: Protagonist[] }).protagonists ?? (protagonists as unknown as Protagonist[]));

describe('offline assembly', () => {
  it('gives each neighbour their own words (no repeated lines)', () => {
    const pick = ['montse', 'jordi', 'pau'].map(id => people.find(p => p.id === id)!);
    const request = { round: 0, proposal: null, protagonists: pick,
      conflict: { id: 'c', title: 'Soroll a la plaça de nit', description: '', cell: { x: 0, y: 0 }, protagonistIds: [], groupIds: [], severity: 2, options: [] } } as unknown as AssemblyTurnRequest;
    const texts = localTurn(request).messages.map(m => m.text);
    expect(new Set(texts).size).toBe(3);
    expect(texts.join(' ')).not.toMatch(/com ho visc jo/);
    const replies = localTurn({ ...request, round: 1, proposal: 'Limitar l’horari de la terrassa a les 23 h' }).messages.map(m => m.text);
    expect(new Set(replies).size).toBeGreaterThan(1);
  });
});
