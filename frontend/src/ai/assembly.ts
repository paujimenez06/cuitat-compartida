import type {
  AssemblyMessage,
  AssemblyOutcome,
  AssemblyProposal,
  AssemblyStance,
  AssemblyTurnRequest,
  AssemblyTurnResponse,
  Conflict,
  NeedId,
  Protagonist,
  Resolution,
} from "../core/contracts";
import type { EventBus } from "../core/events";
import type { Engine } from "../engine";
import { AIClient, client as defaultClient } from "./client";
import { buildContext } from "./context";
import {
  applyAssemblyOutcome,
  canNegotiate,
  decideOutcome,
  type AssemblyVote,
} from "../civic/assembly";

export type AssemblyPhase = "positions" | "proposal" | "responses" | "done";

export interface AssemblyState {
  conflict: Conflict;
  participants: Protagonist[];
  phase: AssemblyPhase;
  /** 0 = positions; 1..maximumNegotiationRounds = responses to a proposal. */
  round: number;
  messages: AssemblyMessage[];
  typing: string | null;
  proposals: AssemblyProposal[];
  proposal: string | null;
  /** Where each proposal was made in the chat, to show it between the messages. */
  proposalMarks: Array<{ index: number; text: string }>;
  outcome: AssemblyOutcome | null;
  resolution: Resolution | null;
  source: AssemblyTurnResponse["source"] | null;
  error: string | null;
}

export const MAX_PROPOSAL_LENGTH = 280;

/** Words in the proposal that point to each need; used only by the offline fallback. */
const NEED_KEYWORDS: Record<NeedId, RegExp> = {
  quiet: /silenci|soroll|horari|hora|descans|tancar|limitar|23|nit tranquil/i,
  safety: /llum|fanal|segur|punt lila|il·lumin|vigil|educador/i,
  activity: /activitat|festa|oci|jove|skate|espai|terrass|concert|trobada|mercat/i,
  accessibility: /accessib|vorera|rampa|pas|caminador|banc/i,
  cleanliness: /net|paperer|brut|lavabo|recollida/i,
  mobility: /bus|bici|carril|trànsit|cotxe|aparcament|patinet/i,
};
const RESTRICTIVE = /limitar|prohibir|tancar|multa|sanci|restring/i;

/**
 * Offline stance for one neighbour: how much the proposal touches what they care about.
 * Restrictive measures cost people who want activity. Deterministic, no invented numbers.
 */
export function localStance(person: Protagonist, proposal: string): AssemblyStance {
  let gain = 0;
  let touched = 0;
  for (const need of Object.keys(NEED_KEYWORDS) as NeedId[]) {
    if (!NEED_KEYWORDS[need].test(proposal)) continue;
    touched++;
    gain += person.needs[need] - 0.5;
  }
  if (RESTRICTIVE.test(proposal)) gain -= (person.needs.activity - 0.5) * 1.2;
  if (!touched && !RESTRICTIVE.test(proposal)) return "negocia";
  if (gain > 0.15) return "accepta";
  if (gain < -0.2) return "rebutja";
  return "negocia";
}

const GAIN: Record<NeedId, string> = {
  quiet: "podré descansar", safety: "tornaré a casa amb més tranquil·litat", activity: "el barri continuarà viu",
  accessibility: "hi podré arribar sense problemes", cleanliness: "la plaça estarà més cuidada", mobility: "ens hi podrem moure millor",
};
const ASK: Record<NeedId, string> = {
  quiet: "cal que de nit s’hi pugui dormir", safety: "falta pensar en com tornem a casa de nit",
  activity: "no podem deixar la plaça sense vida", accessibility: "cal que hi pugui arribar tothom",
  cleanliness: "qui s’encarregarà de deixar-ho net?", mobility: "com hi arribarem sense embussos?",
};
const LOSS: Record<NeedId, string> = {
  quiet: "em continua deixant sense descans", safety: "no resol la inseguretat de tornar de nit",
  activity: "deixa el barri sense vida", accessibility: "torna a deixar fora qui té problemes per moure’s",
  cleanliness: "no evita que tot quedi brut", mobility: "complica encara més moure’s pel barri",
};

/** The need this proposal touches that matters most to the person (or what they care about most). */
function concern(person: Protagonist, proposal: string): NeedId {
  const touched = topNeeds(person).filter(need => NEED_KEYWORDS[need].test(proposal));
  if (RESTRICTIVE.test(proposal) && person.needs.activity >= 0.6) return "activity";
  return touched[0] ?? topNeeds(person)[0];
}

const LOCAL_LINES: Record<AssemblyStance, (proposal: string, need: NeedId) => string> = {
  accepta: (p, need) => `Hi estic d’acord: amb ${p} ${GAIN[need]}. Ho podem provar.`,
  negocia: (p, need) => `${p} és un punt de partida, però ${ASK[need]}`.replace(/([^?])$/, "$1."),
  rebutja: (p, need) => `Ho entenc, però ${p} ${LOSS[need]}. Així no ho puc acceptar.`,
};

/** What each neighbour asks for first, said in their own words (offline fallback, GDD 11.3). */
const NEED_LINES: Record<NeedId, string> = {
  quiet: "necessito poder descansar: si el soroll s’allarga a la nit, l’endemà no estic per res",
  safety: "per a mi és clau tornar a casa amb tranquil·litat: carrers amb llum i amb gent",
  activity: "el barri necessita vida: llocs on trobar-nos, comerços oberts i coses a fer",
  accessibility: "si arribar-hi costa, amb voreres estretes o sense rampes, acabo quedant-me a casa",
  cleanliness: "vull un espai net i cuidat, que no sembli de ningú",
  mobility: "m’importa poder moure’m bé i arribar-hi sense embussos",
};

/** Same need, other words: when two neighbours share it, the second one does not repeat the first. */
const NEED_LINES_AGAIN: Record<NeedId, string> = {
  quiet: "jo també ho visc: les nits de soroll es noten molt l’endemà",
  safety: "jo també: si de nit no hi ha llum ni gent, prefereixo no sortir",
  activity: "jo també hi vull ambient: si la plaça es buida, el barri perd la gràcia",
  accessibility: "jo també: cada esglaó i cada cotxe a la vorera és un obstacle",
  cleanliness: "jo també: quan un lloc està brut, la gent ja no el respecta",
  mobility: "jo també: si costa arribar-hi, no hi anem",
};

function topNeeds(person: Protagonist): NeedId[] {
  return (Object.keys(person.needs) as NeedId[]).sort((a, b) => person.needs[b] - person.needs[a]);
}

function localPosition(person: Protagonist, conflict: Conflict, others: Protagonist[], said: Set<NeedId> = new Set()): AssemblyMessage {
  const first = person.personality.split(/(?<=\.)\s/)[0] ?? person.personality;
  // Their main need, or the next one if an earlier neighbour already said it (no repeated lines).
  const ranked = topNeeds(person);
  const need = ranked.find(id => !said.has(id) && person.needs[id] >= person.needs[ranked[0]] - 0.25) ?? ranked[0];
  const words = said.has(need) ? NEED_LINES_AGAIN[need] : NEED_LINES[need];
  said.add(need);
  const mood = person.satisfaction < 45 ? "Ara mateix no estic bé al barri." : person.satisfaction >= 65 ? "Fins ara m’hi trobo bé, però això em toca." : "";
  // A neighbour they know and who sees it differently: the fallback still sounds like a conversation.
  const other = others.find(o => o.id !== person.id && person.relationships[o.id] && topNeeds(o)[0] !== need);
  const line = other
    ? `Entenc el que defensa ${other.name}, però amb «${conflict.title}» ${words}.`
    : `Amb «${conflict.title}», ${words}.`;
  return {
    protagonistId: person.id,
    text: [first, mood, line].filter(Boolean).join(" "),
    stance: null,
  };
}

/** Replace the effect-free backend scaffold with a playable local turn. */
export function localTurn(request: AssemblyTurnRequest): AssemblyTurnResponse {
  if (request.round === 0 || !request.proposal) {
    return {
      source: "fallback",
      messages: (() => {
        const said = new Set<NeedId>();
        return request.protagonists.map((person) => localPosition(person, request.conflict, request.protagonists, said));
      })(),
      proposals: request.conflict.options
        .filter((option) => option.action === "measure")
        .slice(0, 3)
        .map((option) => ({ id: option.id, text: option.text })),
      outcome: null,
      resolution: null,
    };
  }
  const proposal = request.proposal;
  // Only the first voice quotes the proposal; the rest refer to it, and a repeated reason starts with "Jo també".
  const heard = new Set<string>();
  const messages = request.protagonists.map((person, index) => {
    const stance = localStance(person, proposal);
    const need = concern(person, proposal);
    const quoted = index === 0 ? `«${proposal}»` : "aquesta proposta";
    let text = LOCAL_LINES[stance](quoted, need);
    if (index > 0) text = text.replace(/^«?aquesta proposta»?/, "Aquesta proposta");
    if (heard.has(`${stance}:${need}`)) text = stance === "accepta" ? `Jo també hi estic d’acord: ${GAIN[need]}.`
      : stance === "rebutja" ? `Jo tampoc ho puc acceptar: aquesta proposta ${LOSS[need]}.`
      : `Jo també ho deixaria obert: ${ASK[need]}`.replace(/([^?])$/, "$1.");
    heard.add(`${stance}:${need}`);
    return { protagonistId: person.id, text, stance };
  });
  return { source: "fallback", messages, proposals: [], outcome: null, resolution: null };
}

/** One neighbourhood assembly for one conflict (GDD 11.3). */
export class AssemblySession {
  state: AssemblyState;
  private readonly listeners = new Set<(state: AssemblyState) => void>();
  private abort = new AbortController();
  private closed = false;

  constructor(
    private readonly engine: Engine,
    conflict: Conflict,
    private readonly bus: EventBus = engine.bus,
    private readonly api: AIClient = defaultClient,
  ) {
    const participants = conflict.protagonistIds
      .map((id) => engine.state.protagonists.find((person) => person.id === id))
      .filter((person): person is Protagonist => Boolean(person))
      .slice(0, 4);
    this.state = {
      conflict,
      participants,
      phase: "positions",
      round: 0,
      messages: [],
      typing: null,
      proposals: [],
      proposal: null,
      proposalMarks: [],
      outcome: null,
      resolution: null,
      source: null,
      error: null,
    };
  }

  subscribe(listener: (state: AssemblyState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private set(patch: Partial<AssemblyState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  private nextSpeaker(): string | null {
    const spoken = new Set(
      this.roundMessages().map((message) => message.protagonistId),
    );
    return this.state.participants.find((person) => !spoken.has(person.id))?.id ?? null;
  }

  private roundStart = 0;
  private roundMessages(): AssemblyMessage[] {
    return this.state.messages.slice(this.roundStart);
  }

  /** Run one turn with streaming; on a scaffold/no-key answer, use the local rules. */
  private async turn(round: 0 | 1 | 2, proposal: string | null): Promise<AssemblyTurnResponse> {
    const request: AssemblyTurnRequest = {
      conflict: this.state.conflict,
      protagonists: this.state.participants,
      history: this.state.messages,
      proposal,
      round,
      context: buildContext(this.engine),
    };
    this.roundStart = this.state.messages.length;
    this.set({ typing: this.nextSpeaker(), error: null });
    const response = await this.api.assemblyStream(
      request,
      {
        message: (message) => {
          this.set({ messages: [...this.state.messages, message] });
          this.set({ typing: this.nextSpeaker() });
        },
        reset: () => {
          this.set({
            messages: this.state.messages.slice(0, this.roundStart),
            typing: this.nextSpeaker(),
          });
        },
      },
      this.abort.signal,
    );
    if (response.source !== "fallback") return response;
    // The backend fallback has no real stances; replace this round's messages with local ones.
    const local = localTurn(request);
    this.set({ messages: [...this.state.messages.slice(0, this.roundStart), ...local.messages] });
    return local;
  }

  /** Round 0: every neighbour states their position and the AI suggests three proposals. */
  async start(): Promise<void> {
    if (this.state.phase !== "positions" || this.closed) return;
    try {
      const response = await this.turn(0, null);
      if (this.closed) return;
      this.set({
        phase: "proposal",
        typing: null,
        proposals: response.proposals.slice(0, 3),
        source: response.source,
      });
    } catch (error) {
      this.fail(error);
    }
  }

  /** The player (or the jury, live) proposes a measure; neighbours answer. */
  async propose(text: string): Promise<void> {
    const proposal = text.trim().slice(0, MAX_PROPOSAL_LENGTH);
    if (!proposal || this.state.phase !== "proposal" || this.closed) return;
    const round = Math.min(this.state.round + 1, 2) as 1 | 2;
    this.set({
      phase: "responses",
      round,
      proposal,
      proposals: [],
      proposalMarks: [...this.state.proposalMarks, { index: this.state.messages.length, text: proposal }],
    });
    try {
      const response = await this.turn(round, proposal);
      if (this.closed) return;
      const votes = this.votes();
      const max = this.engine.config.balance;
      if (canNegotiate(votes, round, max)) {
        this.set({
          phase: "proposal",
          typing: null,
          proposals: response.proposals.slice(0, 3),
          source: response.source,
        });
        return;
      }
      this.finish(response.outcome ?? decideOutcome(votes), response.resolution, response.source);
    } catch (error) {
      this.fail(error);
    }
  }

  /** Leaving halfway counts as no agreement (GDD 11.3). */
  abandon(): void {
    if (this.state.phase === "done") return;
    this.abort.abort();
    this.finish("sense_acord", null, this.state.source);
  }

  /** Votes of the latest round with stances. */
  votes(): AssemblyVote[] {
    return this.state.participants.map((person) => ({
      protagonistId: person.id,
      stance:
        [...this.roundMessages()]
          .reverse()
          .find((message) => message.protagonistId === person.id)?.stance ?? null,
    }));
  }

  private finish(
    outcome: AssemblyOutcome,
    aiResolution: Resolution | null,
    source: AssemblyState["source"],
  ): void {
    if (this.closed) return;
    this.closed = true;
    const resolution = applyAssemblyOutcome(
      this.engine.state,
      this.state.conflict,
      outcome,
      this.votes(),
      this.state.proposal,
      aiResolution,
      this.engine.config.balance,
    );
    this.engine.refreshHappiness(true);
    this.set({ phase: "done", typing: null, outcome, resolution, source });
    if (resolution.resolved)
      this.bus.emit("conflictResolved", { conflictId: this.state.conflict.id, resolution });
    this.bus.emit("assemblyClosed", { conflictId: this.state.conflict.id, outcome });
  }

  private fail(error: unknown): void {
    if (this.closed) return;
    this.set({
      typing: null,
      error: error instanceof Error ? error.message : "No s’ha pogut continuar l’assemblea.",
      phase: this.state.round === 0 ? "positions" : "proposal",
    });
  }

  dispose(): void {
    this.abort.abort();
    this.listeners.clear();
  }
}
