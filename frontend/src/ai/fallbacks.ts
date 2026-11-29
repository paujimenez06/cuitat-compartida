import { scriptedConflicts } from "../config";
import type {
  AssemblyTurnRequest,
  AssemblyTurnResponse,
  ChronicleRequest,
  ChronicleResponse,
  Conflict,
  DirectorRequest,
  DirectorResponse,
  FeedResponse,
  Impact,
  ReactionsResponse,
  ResolveRequest,
  ResolveResponse,
  WalkRequest,
  WalkResponse,
  FestivalEvent,
  NeedId,
  Emotion,
  LayerValues,
  ReactionsRequest,
  FeedRequest,
  FeedPost,
  Protagonist,
} from "../core/contracts";

export function scriptedConflict(
  request: DirectorRequest,
  id?: string,
): Conflict | null {
  const samples = request.context.layerSamples;
  const night = ["nit", "matinada"].includes(request.context.time.period);
  const noisy = samples.find((sample) => sample.values.noise > 20);
  const dark = night
    ? samples.find((sample) => sample.values.light < 25)
    : undefined;
  const dirty = samples.find((sample) => sample.values.cleanliness < 35);
  const traffic = samples.find((sample) => sample.values.traffic > 60);
  const inaccessible = samples.find(
    (sample) => sample.values.accessibility < 35,
  );
  const chosen =
    id ??
    (noisy && night
      ? "night_noise"
      : dirty
        ? "weekend_cleanup"
        : inaccessible
          ? "blocked_sidewalk"
          : dark
            ? "dark_park"
            : traffic
              ? "school_traffic"
              : null);
  if (!chosen) return null;
  const template = scriptedConflicts.find((conflict) => conflict.id === chosen);
  if (!template) return null;
  const present = new Set(request.protagonists.map((person) => person.id));
  const protagonistIds = template.protagonistIds.filter((person) =>
    present.has(person),
  );
  if (protagonistIds.length < 2) return null;
  const uid = `${template.id}:${request.context.time.day}:${request.context.recentDecisions.length}`;
  if (
    request.context.activeConflicts.some((conflict) => conflict.id === uid) ||
    request.pastConflicts.some(
      (entry) => entry.conflict.id === uid && entry.resolution.resolved,
    )
  )
    return null;
  const sample =
    (chosen === "night_noise"
      ? noisy
      : chosen === "weekend_cleanup"
        ? dirty
        : chosen === "dark_park"
          ? dark
          : chosen === "school_traffic"
            ? traffic
            : inaccessible) ?? samples[0];
  const home =
    request.protagonists.find((person) => person.id === "montse")?.home ??
    request.protagonists[0]?.home;
  if (!sample && !home) return null;
  return {
    ...structuredClone(template),
    id: uid,
    protagonistIds,
    cell: { ...(sample?.cell ?? home!) },
  };
}
export function localDirector(request: DirectorRequest): DirectorResponse {
  return { conflict: scriptedConflict(request), source: "fallback" };
}
export function localResolve(request: ResolveRequest): ResolveResponse {
  const option = request.conflict.options.find(
    (option) => option.id === request.optionId,
  );
  if (option?.action === "assembly")
    return {
      source: "fallback",
      resolution: {
        summary:
          "S’ha convocat una assemblea per escoltar les necessitats del veïnat.",
        impacts: [],
        layerEffects: [],
        headline: null,
        resolved: false,
      },
    };
  const ignore = option?.action === "ignore";
  const groups = request.conflict.groupIds;
  const impacts: Impact[] = groups.map((id, index) => ({
    target: { kind: "colectivo", id },
    delta: ignore
      ? -1
      : option?.id === "b"
        ? id === "joves"
          ? 3
          : 2
        : id === "gent_gran"
          ? 4
          : id === "comerciants"
            ? -3
            : index === 0
              ? 3
              : -2,
    memory: null,
  }));
  for (const person of request.protagonists.filter((person) =>
    request.conflict.protagonistIds.includes(person.id),
  )) {
    const matching = impacts.find(
      (impact) =>
        impact.target.kind === "colectivo" &&
        person.groupIds.includes(impact.target.id),
    );
    impacts.push({
      target: { kind: "protagonist", id: person.id },
      delta: matching?.delta ?? (ignore ? -1 : 2),
      memory: ignore
        ? "El problema encara no s’ha atès."
        : "S’ha acordat provar una mesura i revisar-la amb el veïnat.",
    });
  }
  const words = request.customMeasure ?? option?.text ?? "";
  const noise = /soroll|horari|descans|terrass/i.test(words);
  return {
    source: "fallback",
    resolution: {
      summary: ignore
        ? "El conflicte continua actiu; les molèsties no desapareixen soles."
        : "Es provarà la mesura proposada i se’n revisaran els efectes amb el veïnat.",
      impacts,
      layerEffects:
        noise && !ignore
          ? [
              {
                layer: "noise",
                center: request.conflict.cell,
                radius: 2,
                delta: -8,
                periods: ["nit", "matinada"],
              },
            ]
          : [],
      headline: ignore
        ? null
        : "El veïnat prova una nova manera de compartir l’espai",
      resolved: !ignore,
    },
  };
}
/** Which layer each need reads, and whether more of it is better (+1) or worse (−1). */
const NEED_LAYER: Record<NeedId, [keyof LayerValues, 1 | -1]> = {
  quiet: ["noise", -1], safety: ["light", 1], activity: ["activity", 1],
  cleanliness: ["cleanliness", 1], accessibility: ["accessibility", 1], mobility: ["traffic", -1],
};
const REACTION_LINES: Record<NeedId, { better: string; worse: string }> = {
  quiet: { better: "Ara a casa hi ha més calma. Ho noto.", worse: "Des de casa ja se sent més soroll: a veure com anirà a la nit." },
  safety: { better: "Amb més llum, tornar a casa és més tranquil.", worse: "El meu carrer ha quedat més fosc." },
  activity: { better: "Hi haurà més vida a prop de casa.", worse: "El barri queda més apagat." },
  cleanliness: { better: "El carrer es veu més cuidat.", worse: "Em preocupa que el carrer s’embruti." },
  accessibility: { better: "Ara és més fàcil arribar-hi.", worse: "Ara costa més passar per aquí." },
  mobility: { better: "Menys cotxes al carrer: s’agraeix.", worse: "Més cotxes pel carrer: més embussos." },
};

/**
 * Offline reactions: each neighbour comments on the biggest change at home among what they care about.
 * The engine already counts the layers in satisfaction, so the memory modifier stays 0 (no double effect).
 */
const REACTION_AGAIN: Record<NeedId, { better: string; worse: string }> = {
  quiet: { better: "Es nota: el carrer està més tranquil.", worse: "Jo també ho noto: a la nit hi haurà més soroll al meu carrer." },
  safety: { better: "Més llum al meu camí: m’hi sento més còmode.", worse: "A mi també se’m fa més fosc el camí de tornada." },
  activity: { better: "Més ambient a prop: ja tinc ganes de baixar-hi.", worse: "Hi haurà menys moviment a prop de casa." },
  cleanliness: { better: "Un racó més cuidat, s’agraeix.", worse: "Caldrà vigilar que no s’ompli de brossa." },
  accessibility: { better: "Passar per aquí serà més fàcil.", worse: "A mi també em costarà més passar." },
  mobility: { better: "El carrer respira millor.", worse: "Jo també hi veig més trànsit." },
};

export const localReactions = (request?: ReactionsRequest): ReactionsResponse => {
  const said = new Set<string>();
  const reactions = (request?.protagonists ?? []).flatMap((person) => {
    const change = request!.layerChanges.find((entry) => entry.cell.x === person.home.x && entry.cell.y === person.home.y);
    if (!change) return [];
    let pick: { need: NeedId; score: number } | null = null;
    for (const need of Object.keys(NEED_LAYER) as NeedId[]) {
      const [layer, sign] = NEED_LAYER[need];
      const delta = (change.after[layer] - change.before[layer]) * sign;
      if (Math.abs(delta) < 1) continue;
      const score = delta * person.needs[need];
      if (!pick || Math.abs(score) > Math.abs(pick.score)) pick = { need, score };
    }
    if (!pick || Math.abs(pick.score) < 0.8) return [];
    const better = pick.score > 0;
    const emotion: Emotion = better ? (person.needs[pick.need] >= 0.7 ? "happy" : "hopeful")
      : person.needs[pick.need] >= 0.7 && Math.abs(pick.score) >= 5 ? "angry" : "worried";
    const key = `${pick.need}:${better}`;
    const phrase = (said.has(key) ? REACTION_AGAIN : REACTION_LINES)[pick.need][better ? "better" : "worse"];
    said.add(key);
    return [{ protagonistId: person.id, phrase, emotion, memoryModifier: 0, memory: null }];
  });
  return { reactions, source: "fallback" };
};
/**
 * Offline "La Xarxa": the latest decision with effects, told by the neighbour it helped most and the one
 * it cost most (only what the engine recorded). Ids follow the decision, so the same post is never repeated.
 */
export const localFeed = (request?: FeedRequest): FeedResponse => {
  const empty: FeedResponse = { posts: [], headline: null, source: "fallback" };
  if (!request) return empty;
  const people = request.protagonists;
  const decision = [...request.context.recentDecisions].reverse()
    .find((entry) => entry.impacts.length || /^Construcció|^Política|assemblea/i.test(entry.summary));
  if (!decision || !people.length) return empty;
  const subject = decision.summary.replace(/^Construcció:\s*/, "").replace(/\.$/, "");
  const effectOn = (person: Protagonist) => decision.impacts.reduce((sum, impact) =>
    sum + (impact.target.kind === "protagonist" ? (impact.target.id === person.id ? impact.delta : 0)
      : person.groupIds.includes(impact.target.id as never) ? impact.delta : 0), 0);
  const ranked = people.map((person) => ({ person, delta: effectOn(person) })).sort((a, b) => b.delta - a.delta);
  const winner = ranked[0].delta > 0 ? ranked[0] : null;
  const loser = ranked.at(-1)!.delta < 0 ? ranked.at(-1)! : null;
  const posts: FeedPost[] = [];
  const post = (person: Protagonist, text: string, tag: string) =>
    posts.push({ id: `local-${decision.id}-${tag}`, authorId: person.id, authorName: person.name, text });
  if (winner) post(winner.person, `«${subject}»: per a mi és una bona notícia. Ho notarem al barri.`, "up");
  if (loser && loser.person !== winner?.person) post(loser.person, `«${subject}»… Entenc qui ho celebra, però a mi em complica el dia a dia.`, "down");
  if (!posts.length) {
    const author = people[decision.id.length % people.length];
    post(author, `Novetat al barri: «${subject}». A veure com ho vivim els veïns.`, "news");
  }
  return { posts, headline: null, source: "fallback" };
};
export function localAssembly(
  request: AssemblyTurnRequest,
): AssemblyTurnResponse {
  const final = request.round === 2;
  return {
    source: "fallback",
    messages: request.protagonists.map((person) => ({
      protagonistId: person.id,
      text: "Vull escoltar totes les necessitats abans d’arribar a un acord.",
      stance: "negocia",
    })),
    proposals: final
      ? []
      : [
          { id: "hours", text: "Acordar horaris de descans" },
          { id: "access", text: "Deixar un pas accessible" },
          { id: "review", text: "Provar la mesura i revisar-la" },
        ],
    outcome: final ? "sense_acord" : null,
    resolution: final
      ? {
          summary: "Encara no hi ha acord.",
          impacts: [],
          layerEffects: [],
          headline: null,
          resolved: false,
        }
      : null,
  };
}
const CHRONICLE_WISH: Record<NeedId, string> = {
  quiet: "que les nits siguin per descansar", safety: "tornar a casa de nit amb tranquil·litat",
  activity: "un barri amb vida i llocs on trobar-nos", accessibility: "que tothom pugui arribar a tot arreu",
  cleanliness: "uns carrers nets i cuidats", mobility: "moure’m pel barri sense embussos",
};

/** Offline chronicle: each voice speaks from the decisions that touched them most (engine records only). */
export function localChronicle(request: ChronicleRequest): ChronicleResponse {
  const short = (text: string) => (text.length > 90 ? `${text.slice(0, 87).trimEnd()}…` : text).replace(/\.$/, "");
  // Earlier voices: a later one does not repeat the same decision or wish word for word.
  const named = new Map<string, string>();
  const wished = new Set<NeedId>();
  return {
    source: "fallback",
    title: "Balanç del mandat",
    voices: request.protagonists.slice(0, 3).map((person) => {
      const effect = (decision: ChronicleRequest["decisions"][number]) => decision.impacts.reduce((sum, impact) =>
        sum + (impact.target.kind === "protagonist" ? (impact.target.id === person.id ? impact.delta : 0)
          : person.groupIds.includes(impact.target.id as never) ? impact.delta : 0), 0);
      const scored = request.decisions.map((decision) => ({ decision, delta: effect(decision) })).filter((entry) => entry.delta !== 0);
      const best = scored.reduce<typeof scored[number] | null>((top, entry) => (entry.delta > 0 && (!top || entry.delta > top.delta) ? entry : top), null);
      const worst = scored.reduce<typeof scored[number] | null>((low, entry) => (entry.delta < 0 && (!low || entry.delta < low.delta) ? entry : low), null);
      const ranked = (Object.keys(person.needs) as NeedId[]).sort((a, b) => person.needs[b] - person.needs[a]);
      const need = ranked.find((id) => !wished.has(id)) ?? ranked[0];
      wished.add(need);
      const lines: string[] = [];
      const mention = (entry: typeof scored[number], helped: boolean) => {
        const before = named.get(entry.decision.id);
        named.set(entry.decision.id, person.name);
        if (before) return helped ? `Igual que ${before}, el que més valoro és aquesta mateixa decisió.` : `A mi també m’ha costat el mateix que a ${before}.`;
        return helped ? `El que més m’ha ajudat: «${short(entry.decision.summary)}».` : `El que més m’ha costat: «${short(entry.decision.summary)}».`;
      };
      if (best) lines.push(mention(best, true));
      if (worst) lines.push(mention(worst, false));
      if (!best && !worst) lines.push("Aquest mandat no m’ha tocat gaire de prop.");
      lines.push(person.satisfaction >= 60 ? "Ara m’hi trobo bé," : person.satisfaction < 45 ? "Encara no m’hi trobo bé," : "Anem fent,");
      lines[lines.length - 1] += ` i el que demano és ${CHRONICLE_WISH[need]}.`;
      return { protagonistId: person.id, text: lines.join(" ") };
    }),
    closing: "No hi ha resposta correcta. Conviure és decidir.",
  };
}
/** Offline walk summary from the engine's own samples: how much of the way is dark, lit, or blocked. */
export const localWalk = (request: WalkRequest): WalkResponse => {
  const route = request.route;
  const dark = route.filter((sample) => sample.visibility < 45).length;
  const incidents = route.reduce((sum, sample) => sum + sample.incidents.length, 0);
  const narrow = route.filter((sample) => sample.layers.accessibility < 40).length;
  const share = route.length ? Math.round((dark / route.length) * 100) : 0;
  const parts = [
    route.length
      ? dark ? `${request.protagonist.name} ha caminat el seu trajecte: ${share} % del camí és fosc o amb poca gent.`
        : `${request.protagonist.name} ha caminat el seu trajecte: tot el camí té llum i vida.`
      : `${request.protagonist.name} ha caminat el seu trajecte.`,
    incidents ? `Ha trobat ${incidents === 1 ? "una incidència" : `${incidents} incidències`} pel camí.` : "",
    narrow ? `En ${narrow === 1 ? "un tram" : `${narrow} trams`} la vorera costa de passar.` : "",
  ];
  return { source: "fallback", protagonistId: request.protagonist.id, summary: parts.filter(Boolean).join(" "), points: [] };
};

/** Task 020: options of the rent conflict. Each activates a housing policy (engine-validated, paid per minute). */
export const RENT_OPTIONS: Conflict["options"] = [
  { id: "affordable_housing", text: "Reservar habitatge assequible als nous edificis", cost: 300, action: "measure", policyId: "habitatge_assequible" },
  { id: "limit_rents", text: "Limitar la pujada dels lloguers", cost: 0, action: "measure", policyId: "limitar_lloguers" },
  { id: "rent_aid", text: "Ajuts al lloguer per a les llars amb menys ingressos", cost: 0, action: "measure", policyId: "ajuts_lloguer" },
  { id: "rent_assembly", text: "Convocar una assemblea veïnal", cost: 0, action: "assembly" },
];

/** Task 020: local version of "Els lloguers del barri", used when the AI is not available. */
export function rentConflict(request: DirectorRequest, cell: Conflict["cell"], day: number): Conflict {
  const people = request.protagonists.filter((person) =>
    person.groupIds.some((id) => id === "joves" || id === "estudiants" || id === "nouvinguts"));
  return {
    id: `rent-${day}`,
    title: "Els lloguers del barri",
    description: "Els lloguers han pujat i algunes llars ja han hagut de marxar. Qui hi viu de fa temps vol quedar-se, i qui hi ha invertit en millores també vol ser escoltat.",
    cell: { ...cell },
    protagonistIds: people.slice(0, 3).map((person) => person.id),
    groupIds: ["joves", "estudiants", "nouvinguts"],
    severity: 3,
    options: structuredClone(RENT_OPTIONS),
  };
}

/** Task 019: local festival conflict, built from the festival data (Gemini G2) when the AI is not available. */
export function festivalConflict(request: DirectorRequest, event: FestivalEvent, startDay: number, bought: readonly string[]): Conflict {
  const people = request.protagonists.filter((person) =>
    person.groupIds.some((id) => id === "gent_gran" || id === "joves" || id === "comerciants"));
  const preparations = event.preparations.filter((preparation) => !bought.includes(preparation.id)).slice(0, 2);
  return {
    id: `fest-${event.id}-${startDay}`,
    title: `Nit de ${event.name}`,
    description: `${event.conflictHints[0] ?? "La festa omple els carrers."} La festa és de tothom, però no tothom la viu igual.`,
    cell: { ...event.center },
    protagonistIds: people.slice(0, 3).map((person) => person.id),
    groupIds: ["gent_gran", "joves", "comerciants"],
    severity: 2,
    options: [
      ...preparations.map((preparation) => ({ id: `prep-${preparation.id}`, text: preparation.name, cost: preparation.cost,
        action: "measure" as const, preparationId: preparation.id })),
      ...[{ id: "fest_info", text: "Informar el veïnat dels horaris i els talls de carrer", cost: 100, action: "measure" as const },
        { id: "fest_mediation", text: "Posar mediadors a les places de nit", cost: 300, action: "measure" as const }].slice(0, 2 - preparations.length),
      { id: "fest_assembly", text: "Convocar una assemblea veïnal", cost: 0, action: "assembly" as const },
      { id: "fest_ignore", text: "Deixar que la festa segueixi", cost: 0, action: "ignore" as const },
    ],
  };
}
