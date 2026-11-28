// Task 031 (JURAT E1): every generated text says who wrote it, and "Per què?" says what it looked at.
import type { AiProvenance, ResponseSource } from '../../core/contracts';
import { element } from '../common';
import { GROUP_LABELS } from '../labels';
import { LAYER_NAMES } from '../shared';
import './ai.css';

/** Fixed sentence of every "Per què?" (regla d'or, GDD §14). */
export const ENGINE_DECIDES = 'La IA no canvia els números: els calcula el motor del joc.';
/** DOM event that asks the game UI to open "Com funciona la IA" (any component can dispatch it). */
export const AI_HELP_EVENT = 'cc:ai-help';

/** "✦ IA" for AI and recorded AI (demo mode), "⚙ Text local" for the offline text; nothing if unknown. */
export function aiBadge(source: ResponseSource | null | undefined): HTMLElement | null {
  if (!source) return null;
  const ai = source !== 'fallback';
  const badge = element('span', ai ? 'ai-badge is-ai' : 'ai-badge is-local', ai ? '✦ IA' : '⚙ Text local');
  const label = ai ? (source === 'demo' ? 'Text generat per IA (gravat per a la demo)' : 'Text generat per IA') : 'Text local, sense IA';
  badge.title = label; badge.setAttribute('aria-label', label); badge.setAttribute('role', 'note');
  return badge;
}

/** Plain-language list of what the request carried. */
export function whyLines(provenance: AiProvenance): string[] {
  const lines: string[] = [];
  if (provenance.layers.length)
    lines.push(`Com està la zona: ${provenance.layers.map(({ layer, value }) => `${LAYER_NAMES[layer]} ${value}/100`).join(' · ')}`);
  if (provenance.decision) lines.push(`Decisió recent: ${provenance.decision}`);
  if (provenance.groups.length) lines.push(`Col·lectius implicats: ${provenance.groups.map(id => GROUP_LABELS[id] ?? id).join(', ')}`);
  if (!lines.length) lines.push('Només l’estat general de la ciutat.');
  return lines;
}

/** Collapsible "Per què?" with the data behind a text, the fixed sentence and a link to "Com funciona la IA". */
export function whyBox(provenance: AiProvenance): HTMLDetailsElement {
  const box = element('details', 'ai-why');
  const summary = element('summary', '', 'Per què?');
  box.append(summary);
  const intro = provenance.source === 'fallback'
    ? 'Aquest text és local (sense connexió amb la IA), escrit a partir de:'
    : 'La IA ha escrit aquest text mirant només aquestes dades del joc:';
  const list = element('ul');
  for (const line of whyLines(provenance)) list.append(element('li', '', line));
  const help = element('button', 'ai-help-link', 'Com funciona la IA →'); help.type = 'button';
  help.addEventListener('click', () => help.dispatchEvent(new CustomEvent(AI_HELP_EVENT, { bubbles: true })));
  box.append(element('p', '', intro), list, element('p', 'ai-engine', ENGINE_DECIDES), help);
  return box;
}

/** Badge + "Per què?" in one row, for cards and posts. */
export function aiFooter(provenance: AiProvenance | null | undefined, source?: ResponseSource | null): HTMLElement | null {
  const badge = aiBadge(provenance?.source ?? source);
  if (!badge) return null;
  const row = element('div', 'ai-footer');
  row.append(badge);
  if (provenance) row.append(whyBox(provenance));
  return row;
}
