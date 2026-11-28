import { COLECTIVOS, type CityIndicators, type ColectivoScores, type NeedWeights } from '../core/contracts';
import { protagonists } from '../config';
import { ForecastBadge, HappinessBar, IndicatorsPanel, ProtagonistCard } from './index';
import { element } from './common';
import './preview.css';

const root = document.querySelector<HTMLElement>('#preview')!;
const header = element('header', 'preview-header');
header.append(element('div', 'preview-brand', 'Ciutat Compartida'));
const happinessHost = element('div', 'preview-happiness');
header.append(happinessHost, element('span', 'preview-clock', 'Dia 3 · Nit'));
const scene = element('main', 'preview-scene');
scene.append(element('span', 'preview-kicker', 'UNA CIUTAT, MOLTES MIRADES'), element('h1', '', 'Conviure és decidir.'),
  element('p', 'preview-intro', 'Una terrassa dona vida a la plaça. Com la viuria cada veí?'));
const illustration = element('div', 'preview-map');
illustration.setAttribute('aria-hidden', 'true');
for (let i = 0; i < 16; i++) illustration.append(element('span', `preview-building building-${i % 4}`));
scene.append(illustration, element('span', 'preview-plaza', 'La plaça del barri'));
const forecastHost = element('div', 'preview-forecast'); scene.append(forecastHost);
const aside = element('aside', 'preview-panel');
const tabs = element('div', 'preview-tabs');
const indicatorsButton = element('button', '', 'Indicadors'); indicatorsButton.type = 'button';
const personButton = element('button', '', 'La Montse'); personButton.type = 'button';
const indicatorsHost = element('div'); const personHost = element('div');
indicatorsHost.id = 'preview-indicators'; personHost.id = 'preview-person';
function select(person: boolean): void {
  indicatorsHost.hidden = person; personHost.hidden = !person;
  indicatorsButton.setAttribute('aria-pressed', String(!person)); personButton.setAttribute('aria-pressed', String(person));
}
indicatorsButton.setAttribute('aria-controls', indicatorsHost.id); personButton.setAttribute('aria-controls', personHost.id);
indicatorsButton.addEventListener('click', () => select(false)); personButton.addEventListener('click', () => select(true));
tabs.append(indicatorsButton, personButton); aside.append(tabs, indicatorsHost, personHost);
root.append(header, scene, aside);
select(false);
const happiness = new HappinessBar(open => { aside.style.visibility = open ? 'hidden' : ''; }); happiness.mount(happinessHost);
const indicators = new IndicatorsPanel(); indicators.mount(indicatorsHost);
const forecast = new ForecastBadge(); forecast.mount(forecastHost);
const card = new ProtagonistCard(); card.mount(personHost);
let elapsed = 0;
function update(): void {
  const wave = Math.sin(elapsed / 8);
  const groups = Object.fromEntries(COLECTIVOS.map((id, i) => [id, 58 + Math.sin(elapsed / 8 + i) * 11])) as ColectivoScores;
  happiness.update({ happiness: { general: 64 + wave * 4, byGroup: groups, byProtagonist: { montse: 48 - wave * 5 } }, gameSeconds: elapsed });
  const values: CityIndicators = { coexistence: 64 + wave * 4, perceivedSafety: 72, noise: 62 + wave * 7, cleanliness: 58,
    mobility: 76, inclusion: Math.min(...Object.values(groups)), publicSpaceUse: 80, activity: 78 + wave * 5, cost: 32 };
  indicators.update(values);
  forecast.update({ valid: true, byGroup: { joves: 4.2 + wave, gent_gran: -5.4, comerciants: 3.1 },
    byProtagonist: { montse: -6.2, pau: 4.8 }, protagonistNames: { montse: 'Montse', pau: 'Pau' } });
  const person = structuredClone(protagonists[0]);
  person.satisfaction = 48 - wave * 5; person.aiModifier = -2;
  person.memory = [
    { id: '1', day: 1, text: 'La nova farola il·lumina el camí de casa.', modifier: 3, causeId: 'streetlight' },
    { id: '2', day: 2, text: 'Hem acordat abaixar la música a la nit.', modifier: 5, causeId: 'assembly:plaza' },
    { id: '3', day: 3, text: 'La terrassa encara se sent des del dormitori.', modifier: -4, causeId: 'terrace' },
  ];
  const needs: NeedWeights = { quiet: 38 - wave * 5, safety: 72, activity: 78, accessibility: 61, cleanliness: 58, mobility: 76 };
  card.update({ protagonist: person, needs });
}
update();
const timer = setInterval(() => { elapsed += 2; update(); }, 2000);
function destroy(): void { clearInterval(timer); happiness.destroy(); indicators.destroy(); forecast.destroy(); card.destroy(); }
if (import.meta.hot) import.meta.hot.dispose(destroy);
