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

describe('offline chronicle', () => {
  it('three different voices even when one decision helped all of them', async () => {
    const { localChronicle } = await import('./fallbacks');
    const pick = ['montse', 'pau', 'jordi'].map(id => people.find(p => p.id === id)!);
    const decision = { id: 'd1', day: 1, kind: 'resolveConflict', summary: 'Consens a l’assemblea: una hora de silenci',
      impacts: pick.map(p => ({ target: { kind: 'protagonist', id: p.id }, delta: 10, memory: '' })) };
    const response = localChronicle({ context: {}, protagonists: pick, decisions: [decision], happinessHistory: [] } as never);
    expect(new Set(response.voices.map(v => v.text)).size).toBe(3);
  });
});

describe('offline reactions', () => {
  it('a neighbour who wants quiet complains when noise rises at home', async () => {
    const { localReactions } = await import('./fallbacks');
    const montse = people.find(p => p.id === 'montse')!;
    const base = { noise: 10, light: 50, activity: 30, cleanliness: 50, accessibility: 50, traffic: 10 };
    const response = localReactions({ protagonists: [montse], change: 'Terrassa', time: {} as never,
      layerChanges: [{ cell: montse.home, before: base, after: { ...base, noise: 25 } }] });
    expect(response.reactions).toHaveLength(1);
    expect(response.reactions[0].phrase).toMatch(/soroll/);
    expect(response.reactions[0].memoryModifier).toBe(0);
    expect(localReactions().reactions).toEqual([]);
  });
});

describe('offline feed', () => {
  it('the neighbour a decision cost speaks about it, once per decision', async () => {
    const { localFeed } = await import('./fallbacks');
    const montse = people.find(p => p.id === 'montse')!, pau = people.find(p => p.id === 'pau')!;
    const decision = { id: 'd9', day: 1, kind: 'build', summary: 'Construcció: Terrassa',
      impacts: [{ target: { kind: 'protagonist', id: 'montse' }, delta: -2, memory: '' }, { target: { kind: 'protagonist', id: 'pau' }, delta: 1, memory: '' }] };
    const response = localFeed({ trigger: 'periodic', protagonists: [montse, pau], context: { recentDecisions: [decision] } as never });
    expect(response.posts.map(p => p.authorId)).toEqual(['pau', 'montse']);
    expect(response.posts[0].id).toBe('local-d9-up');
    expect(localFeed().posts).toEqual([]);
  });
});
