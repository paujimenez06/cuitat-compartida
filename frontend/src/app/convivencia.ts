import type { AiProvenance, ChronicleResponse, Conflict, FeedPost, Reaction, ViewAdapter } from '../core/contracts';
import { aiBadge, aiFooter } from '../ui/ai/AiBadge';
import type { Engine } from '../engine';
import { createConvivencia } from '../civic';
import { AssemblySession } from '../ai/assembly';
import { AssemblyChat } from '../ui/AssemblyChat';
import { ConflictCard } from '../ui/ConflictCard';
import { IncidentCard } from '../ui/IncidentCard';
import { PetitionCard } from '../ui/PetitionCard';
import { element } from '../ui/common';
import { GROUP_LABELS } from '../ui/labels';

/** What the convivencia layer needs from the game screen. */
export interface ConvivenciaHost {
  overlay: HTMLElement;
  view: ViewAdapter;
  notify(text: string): void;
  /** Drop a notice that no longer holds (optional). */
  forgetNotice?(text: string): void;
  /** Open the right-hand sheet with a title and fill its body. */
  openSheet(title: string, kind: string, fill: (body: HTMLElement) => void): void;
  closeSheet(): void;
  /** Register the content of the "Conflictes" and "La Xarxa" tabs. */
  setPanelProvider(kind: 'conflicts' | 'feed', fill: (body: HTMLElement) => void): void;
  changed(): void;
}

const INCIDENT_ICONS: Record<string, string> = {
  litter: '🗑️', dog_fouling: '💩', graffiti: '🎨', parked_scooters: '🛴', night_shouting: '🔊',
};

/**
 * Wires AI reactions, the conflict director, incidents, petitions, the feed and assemblies
 * (tasks 008 and 009) into the game. Game rules stay in `ai/` and `civic/`; this file only
 * moves events to the view and the UI.
 */
export function connectConvivencia(engine: Engine, host: ConvivenciaHost) {
  const bus = engine.bus;
  const civic = createConvivencia(engine, bus);
  const posts: Array<FeedPost & { headline?: boolean; provenance?: AiProvenance }> = [];
  // Task 031: who wrote each AI text and what it looked at ("Per què?"). Frontend only, not saved.
  const provenance = new Map<string, AiProvenance>();
  const voices: Array<{ reaction: Reaction; name: string; provenance?: AiProvenance }> = [];
  let chat: AssemblyChat | null = null;
  let session: AssemblySession | null = null;
  const off: Array<() => void> = [];

  const conflictById = (id: string): Conflict | undefined =>
    engine.state.activeConflicts.find(conflict => conflict.id === id);

  const showConflict = (conflict: Conflict): void => {
    host.openSheet(conflict.title, 'conflict', body => {
      const card = new ConflictCard((id, choice) => civic.director.resolve(id, choice));
      card.mount(body);
      card.update({ conflict, protagonists: engine.state.protagonists, provenance: provenance.get(conflict.id) ?? null });
    });
  };

  const showIncident = (id: string): void => {
    const incident = engine.state.incidents.find(entry => entry.id === id);
    if (!incident) return;
    host.openSheet(`${INCIDENT_ICONS[incident.type] ?? '⚠️'} Incidència`, 'incident', body => {
      const card = new IncidentCard((incidentId, response) => {
        const result = civic.incidents.respond(incidentId, response);
        if (!result.ok && result.reason) host.notify(result.reason);
        refreshMarkers();
        host.changed();
        return result;
      });
      card.mount(body);
      card.update({ incident });
    });
  };

  const showPetition = (id: string): void => {
    const petition = engine.state.petitions.find(entry => entry.id === id);
    if (!petition) return;
    host.openSheet('Recollida de signatures', 'petition', body => {
      const card = new PetitionCard((petitionId, action) => {
        const ok = civic.petitions.respond(petitionId, action);
        host.changed();
        return ok;
      });
      card.mount(body);
      card.update({ petition });
    });
  };

  const refreshMarkers = (): void => {
    host.view.setIncidents(engine.state.incidents);
    for (const conflict of engine.state.activeConflicts) host.view.showAlert(conflict.id, conflict.cell, conflict.title);
  };

  host.setPanelProvider('conflicts', body => {
    const active = engine.state.activeConflicts;
    const open = engine.state.petitions.filter(petition => !petition.addressed);
    if (!active.length && !engine.state.incidents.length && !open.length) {
      body.append(element('p', 'game-empty', 'Ara mateix no hi ha conflictes oberts. Quan n’hi hagi, els trobaràs aquí.'));
      return;
    }
    const list = element('div', 'conv-list');
    for (const conflict of active) {
      const row = element('button', 'conv-row');
      row.append(element('strong', '', `⚠️ ${conflict.title}`),
        element('span', '', conflict.groupIds.map(id => GROUP_LABELS[id]).join(' · ')));
      const badge = aiBadge(provenance.get(conflict.id)?.source);
      if (badge) row.append(badge);
      row.addEventListener('click', () => showConflict(conflict));
      list.append(row);
    }
    for (const incident of engine.state.incidents) {
      const row = element('button', 'conv-row');
      row.append(element('strong', '', `${INCIDENT_ICONS[incident.type] ?? '⚠️'} Incidència`), element('span', '', incident.description));
      row.addEventListener('click', () => showIncident(incident.id));
      list.append(row);
    }
    for (const petition of open) {
      const row = element('button', 'conv-row');
      row.append(element('strong', '', `✍️ Signatures · ${GROUP_LABELS[petition.colectivo]}`), element('span', '', petition.text));
      row.addEventListener('click', () => showPetition(petition.id));
      list.append(row);
    }
    body.append(list);
  });

  host.setPanelProvider('feed', body => {
    if (!posts.length && !voices.length) {
      body.append(element('p', 'game-empty', 'La Xarxa del Barri és a punt. Les primeres publicacions apareixeran aviat.'));
      return;
    }
    const list = element('div', 'conv-feed');
    for (const post of posts) {
      const item = element('article', post.headline ? 'conv-post conv-headline' : 'conv-post');
      item.append(element('strong', '', post.headline ? '📰 Diari del barri' : post.authorName), element('p', '', post.text));
      const footer = aiFooter(post.provenance);
      if (footer) item.append(footer);
      list.append(item);
    }
    body.append(list);
    // Task 031: the neighbours' latest reactions, with who wrote them and why.
    if (voices.length) {
      body.append(element('h3', 'conv-voices-title', 'Les últimes veus'));
      const recent = element('div', 'conv-feed');
      for (const voice of voices) {
        const item = element('article', 'conv-post');
        item.append(element('strong', '', voice.name), element('p', '', voice.reaction.phrase));
        const footer = aiFooter(voice.provenance);
        if (footer) item.append(footer);
        recent.append(item);
      }
      body.append(recent);
    }
  });

  const openAssembly = (conflictId: string): void => {
    const conflict = conflictById(conflictId);
    if (!conflict || session) return;
    host.closeSheet();
    session = new AssemblySession(engine, conflict, bus);
    chat = new AssemblyChat(session, () => {
      chat?.destroy(); chat = null;
      session?.dispose(); session = null;
      host.changed();
    });
    chat.mount(host.overlay);
    void session.start();
  };

  off.push(
    bus.on('conflictOpened', conflict => {
      host.view.showAlert(conflict.id, conflict.cell, conflict.title);
      host.view.focusCell(conflict.cell);
      host.notify(`Nou conflicte: ${conflict.title}`);
      showConflict(conflict);
    }),
    bus.on('conflictResolved', ({ conflictId, resolution }) => {
      if (resolution.resolved) host.view.clearAlert(conflictId);
      // A "Nou conflicte" notice still waiting in the queue would announce a conflict that is already settled.
      const title = engine.state.resolvedConflicts.find(entry => entry.conflict.id === conflictId)?.conflict.title;
      if (resolution.resolved && title) host.forgetNotice?.(`Nou conflicte: ${title}`);
      host.changed();
    }),
    bus.on('assemblyOpened', ({ conflictId }) => openAssembly(conflictId)),
    bus.on('conflictProvenance', ({ conflictId, provenance: entry }) => { provenance.set(conflictId, entry); }),
    bus.on('reactionsReceived', ({ reactions, provenance: entry }) => {
      // Task 031: ✦ = written by the AI, ⚙ = local text (the full label and "Per què?" are in La Xarxa).
      const mark = entry ? (entry.source === 'fallback' ? '⚙ ' : '✦ ') : '';
      for (const reaction of reactions) {
        host.view.showSpeechBubble(reaction.protagonistId, `${mark}${reaction.phrase}`);
        const name = engine.state.protagonists.find(person => person.id === reaction.protagonistId)?.name ?? reaction.protagonistId;
        voices.unshift({ reaction, name, provenance: entry });
      }
      voices.splice(8);
      host.changed();
    }),
    bus.on('incidentOpened', incident => {
      refreshMarkers();
      host.notify(`${INCIDENT_ICONS[incident.type] ?? '⚠️'} ${incident.description}`);
    }),
    bus.on('incidentResolved', () => refreshMarkers()),
    bus.on('petitionOpened', ({ petitionId }) => {
      const petition = engine.state.petitions.find(entry => entry.id === petitionId);
      if (petition) host.notify(`✍️ Recollida de signatures: ${GROUP_LABELS[petition.colectivo]}`);
    }),
    bus.on('protestStarted', () => {
      host.notify('📣 Protesta veïnal: alguns carrers queden tallats una estona.');
      host.changed();
    }),
    bus.on('feedPosted', ({ posts: fresh, headline, provenance: entry }) => {
      if (headline) posts.unshift({ id: `headline-${Date.now()}`, authorId: null, authorName: 'Diari', text: headline, headline: true, provenance: entry });
      posts.unshift(...fresh.map(post => ({ ...post, provenance: entry })));
      posts.splice(30);
    }),
    bus.on('gameLoaded', () => { posts.length = 0; voices.length = 0; provenance.clear(); refreshMarkers(); }),
    host.view.onAlertTap(id => { const conflict = conflictById(id); if (conflict) showConflict(conflict); }),
    host.view.onIncidentTap(id => showIncident(id)),
  );
  refreshMarkers();

  return {
    civic,
    /** Ask the AI for the three-voice chronicle of the mandate review; null if it fails. */
    chronicle: (): Promise<ChronicleResponse | null> => civic.feed.requestChronicle().catch(() => null),
    dispose(): void {
      off.forEach(unsubscribe => unsubscribe());
      chat?.destroy(); session?.dispose();
      civic.dispose();
    },
  };
}
