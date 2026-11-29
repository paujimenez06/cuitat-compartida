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
export const localReactions = (): ReactionsResponse => ({
  reactions: [],
  source: "fallback",
});
export const localFeed = (): FeedResponse => ({
  posts: [],
  headline: null,
  source: "fallback",
});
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
