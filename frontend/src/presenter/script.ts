import type { Building, CivicIncident, GameState, IncidentType } from '../core/contracts';

/**
 * Presentation helpers with no DOM: the tutorial script, the presenter key map and the demo incidents that let
 * Lo Marraco come on stage. Tested in presenter.test.ts.
 */

/** A live action the presenter can fire from the panel, a key or a tutorial step. */
export type PresenterAction = 'tutorial' | 'fog' | 'marraco' | 'aplec' | 'ending' | 'newspaper' | 'season' | 'panel';

export interface TutorialStep {
  title: string;
  text: string;
  /** CSS selector of the part of the screen being explained; the card is centred when it is missing or hidden. */
  target?: string;
  /** Moves the camera to the village while this step is shown. */
  focusVillage?: boolean;
  /** "Prova-ho" buttons shown on the card. */
  try?: Array<{ label: string; action: PresenterAction }>;
}

/** The presentation tutorial: what the game is about, in 13 short steps (one per slide, ~20 s each). */
export const TUTORIAL: readonly TutorialStep[] = [
  {
    title: 'Benvinguts a Ciutat Compartida',
    text: 'Un city builder sobre la Lleida real, amb el seu relleu, els seus carrers i els seus edificis. Aquí fer créixer la ciutat no n’hi ha prou: hi hem de poder conviure tots. Cada decisió agrada a uns i molesta a uns altres.',
  },
  {
    title: 'Tot comença al peu de la Seu Vella',
    text: 'Cada partida comença amb un poble petit al costat del Segre: unes quantes cases, una plaça i el bar d’en Jordi. D’aquí en surt tota una ciutat, com la que veieu.',
    focusVillage: true,
  },
  {
    title: 'De poble a capital',
    text: 'Poble → Vila → Ciutat petita → Ciutat → Capital. Cada fita de població desbloqueja eines noves, veïns nous i reptes nous.',
    target: '.game-milestone',
  },
  {
    title: 'El pressupost',
    text: 'Els impostos de cases, comerços i feines paguen els carrers i els serveis. Si els apuges entren més diners, però la gent s’enfada i alguns marxen.',
    target: '.game-finances',
  },
  {
    title: 'Com viu la ciutat',
    text: 'La felicitat de vuit col·lectius: joves, gent gran, famílies, comerciants, dones de nit, mobilitat reduïda, nouvinguts i estudiants. El que agrada a uns pot molestar els altres.',
    target: '.game-happiness',
  },
  {
    title: 'El temps passa',
    text: 'Matí, tarda, nit i matinada. La mateixa plaça és tranquil·la al matí i sorollosa a la nit. Pots aturar el temps o accelerar-lo.',
    target: '.game-speeds',
  },
  {
    title: 'Construir la ciutat',
    text: 'Traça carrers rectes, pinta zones residencials, comercials i de treball, i els edificis creixen sols. Després hi afegeixes serveis, mobiliari, transport, monuments i polítiques.',
    target: '.game-tabs',
  },
  {
    title: 'Veïns amb nom i cognoms',
    text: 'La Montse, en Pau, en Jordi, la Laia… Cada protagonista té una rutina, necessitats i memòria. Reaccionen a les teves decisions amb intel·ligència artificial, en català i sense estereotips.',
    target: '.world-label.protagonist',
  },
  {
    title: 'Conflictes i assemblees',
    text: 'Soroll a la plaça de nit, voreres plenes de patinets… Cada conflicte té diverses sortides. També el pots portar a l’assemblea de veïns, on cadascú defensa la seva postura i negocieu.',
    target: '.game-notices',
  },
  {
    title: 'Veure la ciutat com…',
    text: 'Capes de soroll, llum, neteja, accessibilitat o trànsit, i la ciutat vista amb els ulls de cada col·lectiu. El mateix carrer pot sortir verd per als joves i vermell per a la gent gran.',
    target: '.layer-rail-toggle',
  },
  {
    title: 'Molt de Lleida',
    text: 'La boira que ho tapa tot, Lo Marraco que espanta els incívics, l’Aplec del Caragol i el diari El Pregó de Ponent. Prova-ho ara mateix:',
    target: '.lleida-bar',
    try: [
      { label: '🌫️ Boira', action: 'fog' },
      { label: '🐉 Lo Marraco', action: 'marraco' },
      { label: '🐌 Aplec', action: 'aplec' },
      { label: '📰 Diari', action: 'newspaper' },
    ],
  },
  {
    title: 'El balanç del mandat',
    text: 'Cada pocs dies el Balanç del mandat recull les teves decisions i el que en pensen els veïns. I si la convivència arriba al 90 %, passa una cosa especial…',
    try: [{ label: '❤️ Lleida t’estima', action: 'ending' }],
  },
  {
    title: 'Ara et toca a tu',
    text: 'Les missions et guien pas a pas. Comença traçant el primer carrer: Ciutat Compartida és fer ciutat, però sobretot fer comunitat.',
    target: '.game-mission',
  },
];

/** Presenter keys (only with ?presenta or ?lleida). Letters no game or camera shortcut uses. */
export const PRESENTER_KEYS: Readonly<Record<string, PresenterAction>> = {
  KeyP: 'panel',
  KeyU: 'tutorial',
  KeyB: 'fog',
  KeyM: 'marraco',
  KeyC: 'aplec',
  KeyI: 'ending',
  KeyN: 'newspaper',
  KeyO: 'season',
};

export const ACTION_LABELS: Readonly<Record<PresenterAction, string>> = {
  panel: 'Mostrar o amagar aquest panell',
  tutorial: '🎓 Tutorial de presentació',
  fog: '🌫️ Boira (posar / treure)',
  marraco: '🐉 Lo Marraco',
  aplec: '🐌 Aplec del Caragol',
  ending: '❤️ Lleida t’estima',
  newspaper: '📰 El Pregó de Ponent',
  season: '🍂 Canviar d’estació',
};

/** Which presenter action a key press asks for (null = not ours, or the user is typing / using a modifier). */
export function presenterAction(event: { code: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }, typing: boolean): PresenterAction | null {
  if (typing || event.ctrlKey || event.metaKey || event.altKey) return null;
  return PRESENTER_KEYS[event.code] ?? null;
}

/** Tutorial navigation keys: a presentation clicker sends PageDown / PageUp; Space and Enter also go forward. */
export function tutorialMove(code: string): 1 | -1 | 0 | null {
  if (code === 'ArrowRight' || code === 'PageDown' || code === 'Enter' || code === 'Space' || code === 'NumpadEnter') return 1;
  if (code === 'ArrowLeft' || code === 'PageUp' || code === 'Backspace') return -1;
  if (code === 'Escape') return 0;
  return null;
}

const DEMO_TYPES: IncidentType[] = ['litter', 'graffiti', 'parked_scooters', 'night_shouting'];
const DEMO_TITLES: Record<IncidentType, string> = {
  litter: 'Brossa fora del contenidor',
  dog_fouling: 'Excrements a la vorera',
  graffiti: 'Pintades a l’espai públic',
  parked_scooters: 'Patinets al mig del pas',
  night_shouting: 'Crits de matinada',
};

/**
 * Lo Marraco needs at least three open complaints with some incivility to scare away. For the presentation, a few
 * incidents appear on the busiest homes (closest to the centre of the city). Returns how many were added.
 */
export function seedDemoIncidents(state: GameState, wanted = 4): number {
  const homes = state.buildings.filter((b: Building) => b.zone !== 'work');
  if (!homes.length) return 0;
  const cx = homes.reduce((sum, b) => sum + b.cell.x, 0) / homes.length, cy = homes.reduce((sum, b) => sum + b.cell.y, 0) / homes.length;
  const taken = new Set(state.incidents.map(i => `${i.cell.x},${i.cell.y}`));
  const spots = homes.map(b => b.cell).filter(c => !taken.has(`${c.x},${c.y}`))
    .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  // Spread them out: never two on neighbouring homes.
  const chosen: typeof spots = [];
  for (const cell of spots) {
    if (chosen.length >= Math.max(0, wanted - state.incidents.length)) break;
    if (chosen.some(c => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 3)) continue;
    chosen.push(cell);
  }
  chosen.forEach((cell, k) => {
    const type = DEMO_TYPES[k % DEMO_TYPES.length];
    const incident: CivicIncident = {
      id: `presenta:${type}:${cell.x},${cell.y}:${state.time.day}`,
      type, cell: { ...cell },
      description: `${DEMO_TITLES[type]}. Cal cuidar aquest espai entre tothom.`,
      responses: ['sanction', 'educate', 'infrastructure', 'ignore'],
    };
    state.incidents.push(incident);
  });
  return chosen.length;
}
