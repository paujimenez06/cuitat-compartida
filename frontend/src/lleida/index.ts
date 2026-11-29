import type { Cell, GameState, ViewAdapter } from '../core/contracts';
import { applyImpacts } from '../civic';
import { dateOf } from '../engine/calendar';
import { population } from '../engine/milestones';
import type { EngineConfig } from '../engine/state';
import { lightColour } from '../sim/roads';
import {
  ACHIEVEMENTS, RULES, blowFog, startFog, endFog, complaints, decideAplec, fogAmount, lightFog, lleidaState, marracoReason, summonMarraco, tick,
  startAplec, reachEnding, wakeMarraco,
  type AplecChoice, type GroupImpact,
} from './events';
import { cityFacts, frontPage, type FrontPage } from './newspaper';
import { GROUND_TINT, SEASONS, seasonOf, seasonTint, type Season } from './seasons';
import { chirp } from './sound';
import './lleida.css';

export { seasonOf, SEASONS } from './seasons';

/** What the Lleida layer needs from the game screen. */
export interface LleidaHost {
  engine: { state: GameState; config: EngineConfig };
  overlay: HTMLElement;
  view: ViewAdapter;
  /** Optional 3D extras of ThreeView (fog and seasonal palette). */
  scene: { setFog(amount: number): void; setSeason(tint: ((color: number) => number) | null, ground: number): void };
  notify(text: string, priority?: 'info' | 'reward' | 'conflict'): void;
  openSheet(title: string, kind: string, fill: (body: HTMLElement) => void): void;
  closeSheet(): void;
  /** Something changed numbers (money, groups): refresh the HUD and save state. */
  changed(): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const button = (text: string, className: string, action: () => void): HTMLButtonElement => {
  const node = el('button', className, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
};

/**
 * Lo Marraco and the snails are part of the event, so (as with traffic) only the in-game Ajustos → Reduir moviment
 * hides them; the OS setting alone (often on in Windows) would remove the whole joke.
 */
const reducedMotion = (): boolean => document.documentElement.hasAttribute('data-a11y-motion');

/** ?season=hivern forces a season (handy to show the palettes in a demo). */
const forcedSeason = (): Season | null => {
  const value = new URLSearchParams(location.search).get('season');
  return value && value in SEASONS ? value as Season : null;
};

/**
 * Seasons, fog, newspaper, Lo Marraco, Aplec del Caragol, sound traffic lights and the "Lleida t'estima" ending.
 * Rules live in events.ts / newspaper.ts; this file only draws them and forwards clicks.
 */
export function connectLleida(host: LleidaHost) {
  const { engine } = host;
  const impacts = (list: GroupImpact[], cause: string): void => {
    applyImpacts(engine.state, list.map(impact => ({ ...impact, memory: cause })), cause, engine.config.balance);
  };
  const gameSeconds = (): number => (engine.state.time.day + engine.state.time.dayProgress) * engine.config.balance.time.daySeconds;
  let lastSeconds = gameSeconds();
  let season: Season | null = null;
  /** Presenter: a season chosen live, over the calendar and ?season. */
  let seasonOverride: Season | null = null;
  let lastPage: FrontPage | null = null;
  let unreadPage = false;
  let sound = true;
  let lastChirp = 0;
  let lightSignature = '';
  let lastFrame = 0;
  const timers: Array<ReturnType<typeof setTimeout>> = [];

  // HUD strip: season, newspaper, Aplec, Marraco and the sound-light toggle.
  const bar = el('div', 'lleida-bar');
  const seasonChip = el('span', 'lleida-season');
  const paperButton = button('📰', 'lleida-btn', () => openNewspaper());
  paperButton.append(el('span', 'lleida-label', ' Diari'));
  paperButton.setAttribute('aria-label', 'Diari');
  paperButton.title = 'El Pregó de Ponent: la portada del diari de la ciutat';
  const aplecButton = button('🐌 Aplec', 'lleida-btn lleida-alert', () => openAplec());
  const soundButton = button('🔊', 'lleida-btn lleida-icon', () => { sound = !sound; refreshBar(); });
  const marracoButton = button('🐉 INVOCAR LO MARRACO', 'lleida-marraco', () => invokeMarraco());
  // Season, newspaper and sound sit in the top HUD next to the date; the big event buttons float on the left.
  const hudClock = host.overlay.querySelector('.game-hud .game-clock');
  bar.append(seasonChip, paperButton, soundButton);
  if (hudClock) { bar.classList.add('in-hud'); hudClock.after(bar); } else host.overlay.append(bar);
  const side = el('div', 'lleida-side');
  // On narrow portrait screens the HUD has no room: the newspaper moves here.
  const sidePaper = button('📰', 'lleida-btn lleida-side-paper', () => openNewspaper());
  sidePaper.setAttribute('aria-label', 'Diari');
  side.append(marracoButton, aplecButton, sidePaper);
  host.overlay.append(side);

  const fogLayer = el('div', 'lleida-fog');
  fogLayer.setAttribute('aria-hidden', 'true');
  host.overlay.prepend(fogLayer);
  let fogCard: HTMLElement | null = null;

  const refreshBar = (): void => {
    const current = season ?? 'primavera';
    seasonChip.replaceChildren(SEASONS[current].icon, el('span', 'lleida-label', ` ${SEASONS[current].name}`));
    seasonChip.setAttribute('aria-label', SEASONS[current].name);
    seasonChip.title = `Estació de l'any (segons el calendari del joc)`;
    paperButton.classList.toggle('has-news', unreadPage);
    sidePaper.classList.toggle('has-news', unreadPage);
    aplecButton.hidden = lleidaState(engine.state).aplec !== 'decision';
    const hasSoundLights = engine.state.items.some(item => item.itemId === 'semafor_sonor');
    soundButton.hidden = !hasSoundLights;
    soundButton.textContent = sound ? '🔊' : '🔇';
    soundButton.title = sound ? 'Silenciar els semàfors sonors' : 'Escoltar els semàfors sonors';
    soundButton.setAttribute('aria-label', soundButton.title);
    const reason = marracoReason(engine.state);
    marracoButton.hidden = complaints(engine.state) < RULES.marracoComplaints;
    marracoButton.disabled = reason !== null;
    marracoButton.title = reason ?? 'Lo Marraco creua el mapa i espanta els incívics';
  };

  const applySeason = (): void => {
    const next = seasonOverride ?? forcedSeason() ?? seasonOf(dateOf(engine.state.time.day, engine.config).month);
    if (next === season) return;
    const first = season === null;
    season = next;
    host.scene.setSeason(seasonTint(next), GROUND_TINT[next]);
    if (!first) host.notify(`${SEASONS[next].icon} Comença ${next === 'estiu' ? "l'" : 'la '}${SEASONS[next].name.toLowerCase()}.`);
    refreshBar();
  };

  // ---- Fog -----------------------------------------------------------------------------------
  const showFogCard = (): void => {
    if (fogCard) return;
    fogCard = el('section', 'lleida-fog-card');
    fogCard.setAttribute('role', 'alertdialog');
    fogCard.setAttribute('aria-label', 'Alerta municipal: boira extrema');
    const head = el('header', 'lleida-fog-head');
    head.append(el('strong', '', '🌫️ ALERTA MUNICIPAL'), el('span', 'lleida-tag', 'Boira extrema'));
    const body = el('div', 'lleida-fog-body');
    body.append(el('p', 'lleida-big', 'Visibilitat: 0 metres'), el('p', 'lleida-quote', '«No és un bug, és Lleida.»'),
      el('p', 'lleida-effect', `Comerç −${Math.round((1 - RULES.fogIncomeRatio) * 100)} % · Convivència ${RULES.fogMood} per col·lectiu mentre duri`));
    const actions = el('div', 'lleida-actions');
    const lamps = button(`💡 Instal·lar faroles (${RULES.lampsCost} €)`, 'lleida-btn', () => {
      const reason = lightFog(engine.state);
      if (reason) host.notify(reason); else { host.notify('💡 Faroles enceses: la boira s’aixeca aviat.'); host.changed(); }
      updateFog();
    });
    const blow = button('', 'lleida-btn lleida-blow', () => {
      if (blowFog(engine.state, impacts)) { host.notify('🌬️ Has bufat la boira! Assoliment: Bufador oficial.', 'reward'); host.changed(); }
      updateFog();
    });
    const wait = button('Esperar', 'lleida-btn lleida-ghost', () => { fogCard?.classList.add('is-small'); });
    actions.append(lamps, blow, wait);
    fogCard.append(head, body, actions);
    fogCard.addEventListener('click', event => { if (event.target === head || head.contains(event.target as Node)) fogCard?.classList.remove('is-small'); });
    host.overlay.append(fogCard);
    updateFog();
  };
  const updateFog = (): void => {
    const amount = fogAmount(engine.state);
    host.scene.setFog(amount);
    fogLayer.style.opacity = String(Math.min(0.82, amount * 0.85));
    const fog = lleidaState(engine.state).fog;
    if (!fog) { fogCard?.remove(); fogCard = null; return; }
    showFogCard();
    const blow = fogCard?.querySelector<HTMLButtonElement>('.lleida-blow');
    if (blow) blow.textContent = `🌬️ Bufar la boira (${fog.blows}/${RULES.blowsToClear})`;
    const lamps = fogCard?.querySelector<HTMLButtonElement>('.lleida-btn');
    if (lamps) lamps.disabled = fog.lamps;
  };

  // ---- Newspaper -----------------------------------------------------------------------------
  const openNewspaper = (): void => {
    lastPage ??= frontPage(cityFacts(engine.state, population(engine.state)), engine.state.time.day);
    unreadPage = false; refreshBar();
    const page = lastPage;
    host.openSheet('📰 El Pregó de Ponent', 'lleida-newspaper', body => {
      const paper = el('article', 'lleida-paper');
      const date = dateOf(page.day, engine.config);
      paper.append(el('div', 'lleida-paper-mast', 'El Pregó de Ponent'),
        el('div', 'lleida-paper-date', `Dia ${page.day + 1} · ${date.day}/${date.month} · Edició del migdia · 1 €`),
        el('h3', 'lleida-paper-headline', page.headline), el('p', 'lleida-paper-sub', page.subhead));
      const list = el('ul', 'lleida-paper-briefs');
      for (const brief of page.briefs) list.append(el('li', '', brief));
      paper.append(list);
      const achieved = lleidaState(engine.state).achievements;
      if (achieved.length) paper.append(el('p', 'lleida-paper-foot', `🏅 ${achieved.map(id => ACHIEVEMENTS[id] ?? id).join(' · ')}`));
      body.append(paper);
    });
  };

  // ---- Lo Marraco ----------------------------------------------------------------------------
  const invokeMarraco = (): void => {
    const reason = marracoReason(engine.state);
    if (reason) { host.notify(reason); return; }
    const scared = summonMarraco(engine.state, impacts);
    host.view.setIncidents(engine.state.incidents);
    host.notify(`🐉 Lo Marraco ha creuat la ciutat: ${scared} ${scared === 1 ? 'incívic ha fugit' : 'incívics han fugit'} espantats!`, 'reward');
    if (!reducedMotion()) {
      const dragon = el('div', 'lleida-dragon', '🐉');
      dragon.setAttribute('aria-hidden', 'true');
      host.overlay.append(dragon);
      timers.push(setTimeout(() => dragon.remove(), 4200));
    }
    host.changed(); refreshBar();
  };

  // ---- Aplec del Caragol ---------------------------------------------------------------------
  const snailRain = (count = 26): void => {
    if (reducedMotion()) return;
    const rain = el('div', 'lleida-snails');
    rain.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const snail = el('span', '', '🐌');
      snail.style.left = `${Math.random() * 96}%`;
      snail.style.animationDelay = `${Math.random() * 2.2}s`;
      snail.style.fontSize = `${18 + Math.random() * 22}px`;
      rain.append(snail);
    }
    host.overlay.append(rain);
    timers.push(setTimeout(() => rain.remove(), 6000));
  };
  const openAplec = (): void => {
    host.openSheet('🐌 L’Aplec del Caragol es descontrola', 'lleida-aplec', body => {
      body.append(el('p', '', 'La ciutat ja és prou gran i l’Aplec del Caragol ha omplert els Camps Elisis: hi ha curses de caragols, colles i olor de llauna a tot arreu.'));
      const stats = el('ul', 'lleida-stats');
      for (const line of [`+${RULES.aplecTourists} turistes`, `+${RULES.aplecIncome.toLocaleString('ca')} € d’ingressos (ja cobrats)`, '+80 % de soroll a la zona de festa',
        'Els veïns es queixen de closques de caragol per tot arreu']) stats.append(el('li', '', line));
      body.append(stats, el('p', 'lleida-question', 'Què fem?'));
      const actions = el('div', 'lleida-actions lleida-column');
      const choose = (choice: AplecChoice, done: string) => () => {
        const reason = decideAplec(engine.state, choice, impacts);
        if (reason) { host.notify(reason); return; }
        host.notify(done, choice === 'bins' ? 'reward' : 'info');
        if (choice === 'bins') snailRain(14);
        host.closeSheet(); host.changed(); refreshBar();
      };
      actions.append(
        button(`🗑️ Instal·lar 200 contenidors (${RULES.binsCost.toLocaleString('ca')} €)`, 'lleida-btn lleida-primary',
          choose('bins', "🏆 Aplec net i festiu! Assoliment: Caragol d'Or de la Paeria.")),
        button('🚫 Prohibir l’Aplec', 'lleida-btn', choose('ban', 'Aplec prohibit: la gent gran descansa, però el jovent i el comerç s’enfaden.')),
        button('🤷 Deixar-ho córrer', 'lleida-btn lleida-ghost', choose('nothing', 'L’Aplec segueix sense control: el comerç fa caixa i els veïns pateixen el soroll.')),
      );
      body.append(actions);
    });
  };

  // ---- Lleida t'estima -----------------------------------------------------------------------
  const showEnding = (): void => {
    const shade = el('div', 'lleida-ending');
    shade.setAttribute('role', 'dialog');
    shade.setAttribute('aria-modal', 'true');
    shade.setAttribute('aria-label', "Lleida t'estima");
    const card = el('div', 'lleida-ending-card');
    const indicators = engine.state.indicators;
    const stats = el('div', 'lleida-ending-stats');
    for (const [label, value] of [['Convivència', indicators.coexistence], ['Civisme', indicators.cleanliness], ['Benestar', engine.state.happiness.general]] as const) {
      const stat = el('div', 'lleida-ending-stat');
      stat.append(el('strong', '', `${Math.round(value)}%`), el('span', '', label));
      stats.append(stat);
    }
    const close = button('Continuar fent ciutat', 'lleida-btn lleida-primary', () => shade.remove());
    card.append(el('div', 'lleida-ending-heart', '🫶'), el('h2', '', "LLEIDA T'ESTIMA ❤️"),
      el('p', '', 'Has construït una ciutat, però sobretot has construït una comunitat.'), stats, close);
    shade.append(card);
    host.overlay.append(shade);
    close.focus();
    snailRain(40);
  };

  // ---- Sound traffic lights ------------------------------------------------------------------
  const refreshSoundLights = (): void => {
    const lights = engine.state.items.filter(item => item.itemId === 'semafor_sonor');
    if (!lights.length || !engine.state.time.speed || document.hidden) return;
    const seconds = gameSeconds();
    const signature = lights.map(item => `${lightColour(item.cell as Cell, 'ns', seconds)}${lightColour(item.cell as Cell, 'ew', seconds)}`).join('|');
    if (signature === lightSignature) return;
    const changedToGreen = lightSignature !== '' && signature.split('|').some((entry, i) => entry !== lightSignature.split('|')[i] && entry.includes('green'));
    lightSignature = signature;
    const now = performance.now();
    if (sound && changedToGreen && now - lastChirp > 2500) { lastChirp = now; chirp(); }
  };

  // ---- Main loop -----------------------------------------------------------------------------
  applySeason();
  // ?boira brings the fog in at once (demo).
  if (new URLSearchParams(location.search).has('boira')) startFog(engine.state, impacts);
  updateFog();
  refreshBar();
  return {
    /** Called every frame after the engine advanced. */
    frame(): void {
      // Four times a second is plenty for fog, events and the HUD strip.
      const now = performance.now();
      if (now - lastFrame < 250) return;
      lastFrame = now;
      const seconds = gameSeconds();
      const elapsed = seconds - lastSeconds;
      lastSeconds = seconds;
      applySeason();
      // Large jumps (loading a save, undo) are not real time passing.
      const signals = elapsed > 0 && elapsed < 30 ? tick(engine.state, {
        seconds: elapsed, season: season ?? 'primavera', population: population(engine.state), random: Math.random, impacts,
      }) : {};
      if (signals.fogStarted) host.notify('🌫️ Boira extrema! Visibilitat: 0 metres.', 'conflict');
      if (signals.fogEnded) host.notify('🌤️ La boira s’ha aixecat.');
      if (signals.aplecStarted) { host.notify('🐌 Comença l’Aplec del Caragol! +500 turistes.', 'reward'); snailRain(); openAplec(); }
      if (signals.newspaper) {
        lastPage = frontPage(cityFacts(engine.state, population(engine.state)), engine.state.time.day);
        unreadPage = true;
        host.notify(`📰 Nova portada: «${lastPage.headline}»`);
      }
      if (signals.ending) showEnding();
      if (Object.keys(signals).length) host.changed();
      updateFog();
      refreshSoundLights();
      refreshBar();
    },
    /** A save was loaded or a decision undone: start the clock again from the new state. */
    reset(): void { lastSeconds = gameSeconds(); season = null; applySeason(); updateFog(); refreshBar(); },
    /**
     * Presentation triggers (src/presenter): each one brings a Lleida moment on stage at once, whatever the city
     * size or the calendar. They go through the same rules and windows as in a normal game.
     */
    demo: {
      /** Fog in (or out, if it is already there). */
      fog(): void {
        if (lleidaState(engine.state).fog) { endFog(engine.state, impacts); host.notify('🌤️ La boira s’ha aixecat.'); }
        else { startFog(engine.state, impacts); host.notify('🌫️ Boira extrema! Visibilitat: 0 metres.', 'conflict'); }
        updateFog(); host.changed();
      },
      /** Summons Lo Marraco; returns why it cannot come yet (for example, too few complaints). */
      marraco(): string | null {
        wakeMarraco(engine.state);
        const reason = marracoReason(engine.state);
        if (reason) { refreshBar(); return reason; }
        invokeMarraco();
        return null;
      },
      aplec(): void {
        const lleida = lleidaState(engine.state);
        if (lleida.aplec === 'done') lleida.aplec = 'pending';
        if (startAplec(engine.state)) { host.notify('🐌 Comença l’Aplec del Caragol! +500 turistes.', 'reward'); snailRain(); host.changed(); }
        refreshBar(); openAplec();
      },
      ending(): void { reachEnding(engine.state); host.changed(); showEnding(); },
      newspaper(): void {
        lastPage = frontPage(cityFacts(engine.state, population(engine.state)), engine.state.time.day);
        openNewspaper();
      },
      /** null goes back to the calendar. */
      season(next: Season | null): void { seasonOverride = next; applySeason(); },
      refresh(): void { refreshBar(); },
    },
    dispose(): void {
      timers.forEach(clearTimeout);
      bar.remove(); side.remove(); fogLayer.remove(); fogCard?.remove();
      host.scene.setFog(0);
    },
  };
}
