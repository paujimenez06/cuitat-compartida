/** @vitest-environment happy-dom */
// Task 031: AI transparency in the interface and the printable mandate report.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { map } from '../../config';
import { directorResponse } from '../../core/api-fixtures';
import type { AiProvenance } from '../../core/contracts';
import { EventBus } from '../../core/events';
import { createGame, defaultConfig } from '../../engine';
import { ConflictCard } from '../ConflictCard';
import { GameUI } from '../GameUI';
import { MandateReview, REFLECTION_QUESTIONS } from '../MandateReview';
import type { UIActions } from '../shared';
import { AI_HELP_EVENT, ENGINE_DECIDES, aiBadge, whyBox } from './AiBadge';

const provenance: AiProvenance = { source: 'ai', layers: [{ layer: 'noise', value: 82 }], decision: 'Terrassa a la plaça', groups: ['gent_gran'] };
const actions = (): UIActions => ({ speed: vi.fn(), save: vi.fn(), reset: vi.fn(), quality: vi.fn(), cancel: vi.fn(), policy: vi.fn(),
  mandate: vi.fn(), addBusStop: vi.fn(), createBus: vi.fn(), removeBus: vi.fn() });

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('badge', () => {
  it('says ✦ IA for the AI and recorded AI, ⚙ Text local for the fallback, and nothing when unknown', () => {
    expect(aiBadge('ai')!.textContent).toBe('✦ IA');
    expect(aiBadge('demo')!.textContent).toBe('✦ IA');
    expect(aiBadge('demo')!.getAttribute('aria-label')).toContain('gravat');
    expect(aiBadge('fallback')!.textContent).toBe('⚙ Text local');
    expect(aiBadge(null)).toBeNull();
  });
});

describe('Per què?', () => {
  it('lists the layers, decision and groups the AI saw, and the fixed sentence', () => {
    const box = whyBox(provenance);
    expect(box.querySelector('summary')!.textContent).toBe('Per què?');
    expect(box.textContent).toContain('Soroll 82/100');
    expect(box.textContent).toContain('Terrassa a la plaça');
    expect(box.textContent).toContain('Gent gran');
    expect(box.textContent).toContain(ENGINE_DECIDES);
  });

  it('the conflict card shows the badge and "Per què?"', () => {
    const card = new ConflictCard(async () => null); card.mount(document.body);
    card.update({ conflict: directorResponse.conflict, provenance });
    expect(document.querySelector('.ai-badge')!.textContent).toBe('✦ IA');
    expect(document.querySelector('.ai-why')).not.toBeNull();
  });
});

describe('Com funciona la IA', () => {
  it('opens from GameUI and from any "Com funciona la IA →" link', () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(createGame(map, defaultConfig), { net: 0 }, {}, 0);
    ui.showAiHelp();
    expect(document.querySelector('.game-sheet h2')!.textContent).toBe('Com funciona la IA');
    expect(document.querySelector('.game-sheet')!.textContent).toContain('No decideix els números');
    ui.closePanels();
    const box = whyBox(provenance); document.body.append(box);
    box.querySelector<HTMLButtonElement>('.ai-help-link')!.click();
    expect(document.querySelector('.game-sheet:not([hidden]) h2')!.textContent).toBe('Com funciona la IA');
    ui.destroy();
  });

  it('the link only dispatches a DOM event (no dependency on the game UI)', () => {
    const heard = vi.fn(); window.addEventListener(AI_HELP_EVENT, heard);
    const box = whyBox(provenance); document.body.append(box);
    box.querySelector<HTMLButtonElement>('.ai-help-link')!.click();
    expect(heard).toHaveBeenCalledOnce();
    window.removeEventListener(AI_HELP_EVENT, heard);
  });
});

describe('printable mandate report', () => {
  it('has the reflection questions, an "Imprimir informe" button and the chronicle badge', () => {
    const scores = { joves: 60, gent_gran: 60, families: 60, comerciants: 60, dones_nit: 60, mobilitat_reduida: 60, nouvinguts: 60, estudiants: 60 };
    const indicators = { coexistence: 60, perceivedSafety: 60, noise: 40, cleanliness: 60, mobility: 60, inclusion: 60, publicSpaceUse: 60, activity: 60, cost: 40 };
    const review = new MandateReview(); review.mount(document.body);
    review.update({ review: { fromDay: 0, toDay: 7, start: scores, end: scores, difference: scores, decisions: [], indicators, history: [] },
      chronicle: { title: 'Una setmana a la plaça', voices: [{ protagonistId: 'montse', text: 'Hem parlat molt.' }], closing: '', source: 'fallback' } });
    for (const question of REFLECTION_QUESTIONS) expect(document.body.textContent).toContain(question);
    expect(document.querySelector('.mandate-voices-head .ai-badge')!.textContent).toBe('⚙ Text local');
    const print = vi.fn(); vi.stubGlobal('print', print);
    [...document.querySelectorAll('button')].find(button => button.textContent === 'Imprimir informe')!.click();
    expect(print).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
    review.destroy();
  });
});
