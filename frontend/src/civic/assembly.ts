import { balance as defaults } from "../config";
import {
  COLECTIVOS,
  type AssemblyOutcome,
  type AssemblyStance,
  type BalanceConfig,
  type Conflict,
  type GameState,
  type Impact,
  type Resolution,
} from "../core/contracts";
import { applyResolution } from "./effects";

export interface AssemblyVote {
  protagonistId: string;
  stance: AssemblyStance | null;
}

/** consens = everyone accepts; majoria = more than half accept; anything else is sense_acord. */
export function decideOutcome(votes: readonly AssemblyVote[]): AssemblyOutcome {
  if (!votes.length) return "sense_acord";
  const accepted = votes.filter((vote) => vote.stance === "accepta").length;
  if (accepted === votes.length) return "consens";
  if (accepted > votes.length / 2) return "majoria";
  return "sense_acord";
}

/** True while somebody is still negotiating and another round is allowed. */
export function canNegotiate(
  votes: readonly AssemblyVote[],
  round: number,
  config: BalanceConfig = defaults,
): boolean {
  return (
    round < config.assembly.maximumNegotiationRounds &&
    votes.some((vote) => vote.stance === "negocia") &&
    decideOutcome(votes) !== "consens"
  );
}

/** Income keeps `1 - incomeReductionRatio` until the end of the next `incomeReductionPeriods` periods. */
export function addAssemblyIncomeCost(
  state: GameState,
  id: string,
  config: BalanceConfig = defaults,
): void {
  const periods = config.time.periods;
  const index = periods.indexOf(state.time.period) + config.assembly.incomeReductionPeriods + 1;
  state.incomeModifiers ??= [];
  state.incomeModifiers.push({
    id: `assembly:${id}`,
    ratio: 1 - config.assembly.incomeReductionRatio,
    untilDay: state.time.day + Math.floor(index / periods.length),
    untilPeriod: periods[index % periods.length],
  });
}

/** Impacts of GDD 11.3, before the ±15 limit that `applyResolution` enforces. */
export function assemblyImpacts(
  outcome: AssemblyOutcome,
  votes: readonly AssemblyVote[],
  proposal: string,
  config: BalanceConfig = defaults,
): Impact[] {
  const rules = config.assembly;
  const person = (id: string, delta: number, memory: string): Impact => ({
    target: { kind: "protagonist", id },
    delta,
    memory,
  });
  if (outcome === "consens") {
    const delta = Math.round((rules.consensusMinimum + rules.consensusMaximum) / 2);
    return [
      ...votes.map((vote) =>
        person(vote.protagonistId, delta, `A l’assemblea vam arribar a un acord: ${proposal}`),
      ),
      ...COLECTIVOS.map((id) => ({
        target: { kind: "colectivo" as const, id },
        delta: rules.consensusGlobalBonus,
        memory: null,
      })),
    ];
  }
  if (outcome === "majoria") {
    return votes.flatMap((vote) =>
      vote.stance === "accepta"
        ? [person(vote.protagonistId, rules.majorityAcceptDelta, `L’assemblea va aprovar una proposta que comparteixo: ${proposal}`)]
        : vote.stance === "rebutja"
          ? [person(vote.protagonistId, rules.majorityRejectDelta, `L’assemblea va aprovar una proposta amb la qual no estic d’acord: ${proposal}`)]
          : [],
    );
  }
  return votes.map((vote) =>
    person(vote.protagonistId, rules.noAgreementDelta, "L’assemblea va acabar sense acord."),
  );
}

/**
 * Apply the closing of an assembly. Engine numbers win: the AI may only add layer effects,
 * which `applyResolution` bounds. Without agreement the conflict stays active.
 */
export function applyAssemblyOutcome(
  state: GameState,
  conflict: Conflict,
  outcome: AssemblyOutcome,
  votes: readonly AssemblyVote[],
  proposal: string | null,
  aiResolution: Resolution | null,
  config: BalanceConfig = defaults,
): Resolution {
  const text = proposal?.trim() || "la proposta debatuda";
  const resolved = outcome !== "sense_acord";
  const summary =
    outcome === "consens"
      ? `Consens a l’assemblea: ${text}`
      : outcome === "majoria"
        ? `Acord per majoria a l’assemblea: ${text}`
        : "L’assemblea ha acabat sense acord. El conflicte continua obert.";
  const resolution: Resolution = {
    summary,
    impacts: assemblyImpacts(outcome, votes, text, config),
    layerEffects: resolved ? aiResolution?.layerEffects ?? [] : [],
    headline: aiResolution?.headline ?? null,
    resolved,
  };
  addAssemblyIncomeCost(state, conflict.id, config);
  return applyResolution(state, conflict, resolution, config);
}
