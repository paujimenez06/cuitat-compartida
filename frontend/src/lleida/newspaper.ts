import type { GameState } from '../core/contracts';

/** A front page built from what the player has done (rules only, no AI). */
export interface FrontPage {
  day: number;
  headline: string;
  subhead: string;
  briefs: string[];
}

export interface CityFacts {
  population: number;
  money: number;
  happiness: number;
  counts: Record<string, number>;
  incidents: number;
  protests: number;
  decisions: string[];
}

const PARKS = ['small_park', 'park', 'big_park', 'playground', 'dog_park'];

export function cityFacts(state: GameState, population: number): CityFacts {
  const counts: Record<string, number> = {};
  for (const item of state.items) counts[item.itemId] = (counts[item.itemId] ?? 0) + 1;
  return {
    population: Math.round(population),
    money: Math.round(state.money),
    happiness: Math.round(state.happiness.general),
    counts,
    incidents: state.incidents.length,
    protests: state.protests.length,
    decisions: state.decisions.slice(-3).map(decision => decision.summary),
  };
}

const n = (facts: CityFacts, ids: readonly string[]): number => ids.reduce((sum, id) => sum + (facts.counts[id] ?? 0), 0);
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The headline is the most striking contrast in the city; the briefs add a few plain facts. */
export function frontPage(facts: CityFacts, day: number): FrontPage {
  const parks = n(facts, PARKS);
  const medical = n(facts, ['centre_medic']);
  const schools = n(facts, ['school']);
  const lights = n(facts, ['semafor', 'semafor_sonor']);
  const sound = n(facts, ['semafor_sonor']);
  const benches = n(facts, ['bench', 'backrest_bench']);
  const candidates: Array<[number, string, string]> = [];
  if (parks >= 3 && medical === 0)
    candidates.push([90, `L'alcaldia construeix ${plural(parks, 'parc', 'parcs')}, però segueix sense haver-hi cap centre mèdic`,
      'Els veïns celebren el verd, però la gent gran pregunta on s’ha d’anar quan es troba malament.']);
  if (facts.protests > 0)
    candidates.push([85, `${plural(facts.protests, 'protesta', 'protestes')} al carrer: el veïnat vol ser escoltat`,
      'Les signatures s’acumulen a la Paeria i els col·lectius demanen una assemblea.']);
  if (facts.incidents >= 3)
    candidates.push([70, `Queixes veïnals: ${facts.incidents} incidències de civisme pendents`,
      'Brutícia, soroll i patinets mal aparcats. Algú ja demana invocar Lo Marraco.']);
  if (lights > 0 && sound === 0)
    candidates.push([55, `La ciutat té ${plural(lights, 'semàfor', 'semàfors')}, però cap de sonor`,
      'Les entitats de persones cegues recorden que creuar un carrer també ha de ser cosa de totes.']);
  if (sound > 0)
    candidates.push([50, `${plural(sound, 'semàfor sonor', 'semàfors sonors')} ja fan «tic-tic» als encreuaments`,
      'Una ciutat que s’escolta: les persones cegues guanyen autonomia per creuar.']);
  if (facts.money < 0)
    candidates.push([80, 'Números vermells a la Paeria', `La caixa municipal és a ${facts.money.toLocaleString('ca')} €. L'oposició demana austeritat.`]);
  if (facts.happiness >= 75)
    candidates.push([60, `Enquesta: el ${facts.happiness} % dels veïns està content amb la ciutat`, 'La convivència és el gran tema de conversa a les terrasses.']);
  if (facts.happiness < 40)
    candidates.push([65, `Malestar: només el ${facts.happiness} % dels veïns està content`, 'Les places es buiden i els comerços noten el mal humor.']);
  if (medical > 0 && parks >= 2)
    candidates.push([45, 'Salut i verd: la ciutat combina parcs i atenció primària', 'Els metges recomanen passejar pels parcs nous.']);
  if (benches === 0 && facts.population > 80)
    candidates.push([40, 'On seiem? La ciutat no té ni un banc', 'La gent gran demana bancs amb respatller per poder descansar.']);
  candidates.push([10, `La ciutat ja té ${facts.population.toLocaleString('ca')} habitants`, 'Nous veïns arriben cada setmana al peu de la Seu Vella.']);
  candidates.sort((a, b) => b[0] - a[0]);
  const [, headline, subhead] = candidates[0];
  const briefs = [
    `👥 ${facts.population.toLocaleString('ca')} habitants · 💶 ${facts.money.toLocaleString('ca')} €`,
    `🌳 ${plural(parks, 'parc', 'parcs')} · ✚ ${plural(medical, 'centre mèdic', 'centres mèdics')} · 🏫 ${plural(schools, 'escola', 'escoles')}`,
    ...candidates.slice(1, 3).map(([, text]) => `• ${text}`),
    ...facts.decisions.slice(-2).map(text => `🏛️ Darrera decisió: ${text}`),
  ];
  return { day, headline, subhead, briefs };
}
