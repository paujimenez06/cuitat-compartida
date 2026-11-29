import type { Cell, GameState, ViewAdapter } from '../core/contracts';
import { SEASONS, type Season } from '../lleida/seasons';
import { ACTION_LABELS, PRESENTER_KEYS, TUTORIAL, presenterAction, seedDemoIncidents, tutorialMove, type PresenterAction } from './script';
import './presenter.css';

/** The Lleida demo triggers (connectLleida(...).demo). */
export interface LleidaDemo {
  fog(): void;
  marraco(): string | null;
  aplec(): void;
  ending(): void;
  newspaper(): void;
  season(next: Season | null): void;
  refresh(): void;
}

export interface PresenterHost {
  engine: { state: GameState };
  overlay: HTMLElement;
  view: ViewAdapter;
  lleida: LleidaDemo;
  notify(text: string, priority?: 'info' | 'reward' | 'conflict'): void;
  changed(): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
const SEASON_ORDER: Season[] = ['primavera', 'estiu', 'tardor', 'hivern'];
const keyName = (code: string) => code.replace(/^Key/, '');

/**
 * Presentation mode (`?presenta`, and always in the private `?lleida` demo): a small panel and keys that bring the
 * Lleida moments on stage at once (fog, Lo Marraco, the Aplec, "Lleida t'estima", the newspaper, the seasons), and a
 * step-by-step tutorial that explains the game to an audience (`?tutorial` opens it on load).
 */
export function connectPresenter(host: PresenterHost, options: { open?: boolean; tutorial?: boolean } = {}) {
  const abort = new AbortController();
  let seasonIndex = -1;

  // ---- Panel ---------------------------------------------------------------------------------
  const panel = el('aside', 'pres-panel');
  panel.setAttribute('aria-label', 'Panell del presentador');
  panel.hidden = !options.open;
  const head = el('header', 'pres-head');
  head.append(el('strong', '', '🎤 Presentació'), el('span', 'pres-hint', 'P amaga'));
  const close = el('button', 'pres-x', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Amagar el panell del presentador');
  close.addEventListener('click', () => { panel.hidden = true; toggle.hidden = false; });
  head.append(close);
  const list = el('div', 'pres-actions');
  for (const [code, action] of Object.entries(PRESENTER_KEYS)) {
    if (action === 'panel') continue;
    const b = el('button', 'pres-action');
    b.type = 'button';
    b.append(el('span', '', ACTION_LABELS[action]), el('kbd', '', keyName(code)));
    b.addEventListener('click', () => run(action));
    list.append(b);
  }
  panel.append(head, list);
  const toggle = el('button', 'pres-toggle', '🎤');
  toggle.type = 'button';
  toggle.title = 'Panell del presentador (P)';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.hidden = !panel.hidden;
  toggle.addEventListener('click', () => { panel.hidden = false; toggle.hidden = true; });
  // Below the game's own sheets (Aplec, conflicts…), so the panel never hides their buttons; above the fog veil.
  const fog = host.overlay.querySelector('.lleida-fog');
  if (fog) fog.after(panel, toggle); else host.overlay.prepend(panel, toggle);

  // ---- Actions -------------------------------------------------------------------------------
  function run(action: PresenterAction): void {
    const { lleida } = host;
    // The Lleida moments open their own windows (fog alert, Aplec, newspaper, ending): the tutorial steps aside so
    // they can be used, and a pill brings it back on the same step.
    if (tutorial.open && action !== 'panel' && action !== 'tutorial' && action !== 'season') tutorial.suspend();
    switch (action) {
      case 'panel': panel.hidden = !panel.hidden; toggle.hidden = !panel.hidden; break;
      case 'tutorial': if (tutorial.open) tutorial.close(); else if (tutorial.suspended) tutorial.resume(); else tutorial.show(0); break;
      case 'fog': lleida.fog(); break;
      case 'marraco': {
        // First press: the complaints appear (and the big red button). Second press: Lo Marraco crosses the city.
        const reason = lleida.marraco();
        if (!reason) break;
        const added = seedDemoIncidents(host.engine.state);
        if (added) {
          host.view.setIncidents(host.engine.state.incidents);
          lleida.refresh(); host.changed();
          host.notify(`⚠️ ${added} queixes veïnals per incivisme! Ja es pot invocar Lo Marraco (botó vermell o tecla M).`, 'conflict');
        } else host.notify(reason);
        break;
      }
      case 'aplec': lleida.aplec(); break;
      case 'ending': lleida.ending(); break;
      case 'newspaper': lleida.newspaper(); break;
      case 'season': {
        seasonIndex = (seasonIndex + 1) % (SEASON_ORDER.length + 1);
        const next = SEASON_ORDER[seasonIndex] ?? null;
        lleida.season(next);
        host.notify(next ? `${SEASONS[next].icon} ${SEASONS[next].name}` : '📅 Estació segons el calendari');
        break;
      }
    }
  }

  // ---- Tutorial ------------------------------------------------------------------------------
  const tutorial = (() => {
    const root = el('div', 'pres-tutorial');
    root.hidden = true;
    const spot = el('div', 'pres-spot');
    const card = el('section', 'pres-card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-live', 'polite');
    root.append(spot, card);
    host.overlay.append(root);
    let index = 0;
    const villageCentre = (): Cell | null => {
      const homes = host.engine.state.buildings;
      if (!homes.length) return null;
      const first = homes.slice(0, 21);
      return { x: Math.round(first.reduce((s, b) => s + b.cell.x, 0) / first.length), y: Math.round(first.reduce((s, b) => s + b.cell.y, 0) / first.length) };
    };
    const place = (): void => {
      const step = TUTORIAL[index];
      const target = step.target ? document.querySelector<HTMLElement>(step.target) : null;
      const rect = target?.getBoundingClientRect();
      const visible = rect && rect.width > 4 && rect.height > 4;
      root.classList.toggle('is-centred', !visible);
      if (!visible || !rect) { spot.hidden = true; card.style.left = ''; card.style.top = ''; return; }
      spot.hidden = false;
      const pad = 6;
      Object.assign(spot.style, { left: `${rect.left - pad}px`, top: `${rect.top - pad}px`, width: `${rect.width + pad * 2}px`, height: `${rect.height + pad * 2}px` });
      // The card goes below the target, or above it when the target is low on the screen; kept inside the window.
      const cw = card.offsetWidth || 360, ch = card.offsetHeight || 200;
      const below = rect.bottom + 16 + ch < innerHeight;
      const top = below ? rect.bottom + 16 : Math.max(12, rect.top - ch - 16);
      const left = Math.min(Math.max(12, rect.left + rect.width / 2 - cw / 2), innerWidth - cw - 12);
      card.style.left = `${left}px`;
      card.style.top = `${top}px`;
    };
    const render = (): void => {
      const step = TUTORIAL[index];
      card.replaceChildren();
      card.setAttribute('aria-label', step.title);
      const top = el('div', 'pres-card-top');
      top.append(el('span', 'pres-count', `${index + 1} / ${TUTORIAL.length}`));
      const x = el('button', 'pres-x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'Tancar el tutorial');
      x.addEventListener('click', () => api.close());
      top.append(x);
      card.append(top, el('h2', '', step.title), el('p', '', step.text));
      if (step.try?.length) {
        const tries = el('div', 'pres-try');
        for (const t of step.try) {
          const b = el('button', 'pres-try-btn', t.label);
          b.type = 'button';
          b.addEventListener('click', () => run(t.action));
          tries.append(b);
        }
        card.append(tries);
      }
      const nav = el('div', 'pres-nav');
      const back = el('button', 'pres-nav-btn pres-ghost', '◀ Enrere');
      back.type = 'button';
      back.disabled = index === 0;
      back.addEventListener('click', () => api.go(-1));
      const last = index === TUTORIAL.length - 1;
      const next = el('button', 'pres-nav-btn', last ? 'Som-hi! ▶' : 'Següent ▶');
      next.type = 'button';
      next.addEventListener('click', () => (last ? api.close() : api.go(1)));
      const dots = el('div', 'pres-dots');
      TUTORIAL.forEach((_, k) => dots.append(el('span', k === index ? 'is-on' : '')));
      nav.append(back, dots, next);
      card.append(nav);
      if (step.focusVillage) { const c = villageCentre(); if (c) host.view.focusCell(c); }
      place();
      requestAnimationFrame(place);
    };
    const resume = el('button', 'pres-resume');
    resume.type = 'button';
    resume.hidden = true;
    resume.addEventListener('click', () => api.resume());
    host.overlay.append(resume);
    const api = {
      get open() { return !root.hidden; },
      get suspended() { return !resume.hidden; },
      show(at: number): void { index = Math.max(0, Math.min(TUTORIAL.length - 1, at)); root.hidden = false; resume.hidden = true; render(); },
      go(delta: number): void { if (index + delta < 0 || index + delta >= TUTORIAL.length) return; index += delta; render(); },
      close(): void { root.hidden = true; resume.hidden = true; },
      /** Hide while the audience looks at (and uses) a window the step opened. */
      suspend(): void {
        root.hidden = true;
        resume.textContent = `🎓 Tornar al tutorial (${index + 1}/${TUTORIAL.length}) ▶`;
        resume.hidden = false;
      },
      resume(): void { api.show(index); },
      place,
    };
    addEventListener('resize', () => { if (api.open) place(); }, { signal: abort.signal });
    return api;
  })();

  // Keys: the tutorial owns the navigation keys while it is open (capture phase, before the camera and the game).
  addEventListener('keydown', event => {
    if (isTyping(event.target)) return;
    // A clicker's next / previous brings a suspended tutorial back.
    if (tutorial.suspended && (event.code === 'PageDown' || event.code === 'PageUp')) {
      event.preventDefault(); event.stopImmediatePropagation();
      tutorial.resume();
      return;
    }
    if (tutorial.open) {
      const move = tutorialMove(event.code);
      if (move !== null) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (move === 0) tutorial.close(); else tutorial.go(move);
        return;
      }
    }
    if (event.repeat) return;
    const action = presenterAction(event, false);
    if (!action) return;
    event.preventDefault(); event.stopImmediatePropagation();
    run(action);
  }, { capture: true, signal: abort.signal });

  if (options.tutorial) tutorial.show(0);
  return {
    run,
    tutorial,
    dispose(): void { abort.abort(); panel.remove(); toggle.remove(); document.querySelector('.pres-tutorial')?.remove(); document.querySelector('.pres-resume')?.remove(); },
  };
}
