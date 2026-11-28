// Task 031 (JURAT E1): "Com funciona la IA" — a short page in plain Catalan, opened from Ajuda and from every "Per què?".
import { element } from '../common';

const SECTIONS: Array<[string, string[]]> = [
  ['Què fa la IA', [
    'Dona veu als veïns: reaccions curtes quan canvies la ciutat, publicacions a La Xarxa del Barri i la crònica del mandat.',
    'Proposa conflictes de convivència a partir del que passa al mapa i fa parlar els veïns a les assemblees.',
  ]],
  ['Què no fa', [
    'No decideix els números. El soroll, la felicitat, els diners o la població els calcula el motor del joc amb regles fixes; la IA només pot proposar efectes petits que el motor comprova i limita.',
    'No guarda converses ni aprèn de tu. Cada petició és independent.',
  ]],
  ['Quines dades rep', [
    'Només l’estat del joc: valors de les capes (soroll, llum, neteja…), indicadors, decisions recents i els veïns inventats del joc.',
    'Cap dada personal: no hi ha comptes, ni noms reals, ni ubicació. La partida es guarda només al teu dispositiu.',
  ]],
  ['Quins models', [
    'Un model ràpid (Claude Haiku) per a reaccions i publicacions, i un de més capaç (Claude Sonnet) per a conflictes i assemblees.',
    'Les respostes es validen. Si fallen o triguen més de 8 segons, el joc fa servir un text local (⚙ Text local).',
  ]],
  ['Com escriu', [
    'En català proper i amb una guia de to: cap col·lectiu és «el problema» i cap barri real és conflictiu. La riquesa del joc surt de les teves decisions, no de dades reals de renda.',
  ]],
  ['Límits', [
    'Es pot equivocar o repetir-se. Per això cada text diu qui l’ha escrit (✦ IA o ⚙ Text local) i, a «Per què?», quines dades ha mirat.',
  ]],
];

export function fillAiHelp(body: HTMLElement): void {
  body.classList.add('ai-help');
  body.append(element('p', 'ai-help-lead', 'Una IA municipal ha de ser explicable: aquí cada frase diu d’on surt.'));
  for (const [title, paragraphs] of SECTIONS) {
    body.append(element('h3', '', title));
    for (const text of paragraphs) body.append(element('p', '', text));
  }
}
