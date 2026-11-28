import { balance as defaults } from "../config";
import {
  COLECTIVOS,
  type BalanceConfig,
  type Conflict,
  type GameState,
  type Impact,
  type Resolution,
} from "../core/contracts";
import { MAX_LAYER_RADIUS, MEMORY_LIMIT } from "./constants";
import { clamp, decision, uniqueId } from "./shared";

/** Return actual accepted deltas; unknown targets and non-finite proposals are ignored. */
export function applyImpacts(
  state: GameState,
  impacts: readonly Impact[],
  cause: string,
  balance: BalanceConfig = defaults,
): Impact[] {
  state.groupModifiers ??= {};
  const accepted: Impact[] = [];
  const { minimumModifier: min, maximumModifier: max } = balance.ai;
  for (const impact of impacts) {
    if (!Number.isFinite(impact.delta)) continue;
    const delta = clamp(impact.delta, min, max);
    if (impact.target.kind === "colectivo") {
      const id = impact.target.id;
      if (!COLECTIVOS.includes(id)) continue;
      const before = clamp(state.groupModifiers[id] ?? 0, min, max);
      const after = clamp(before + delta, min, max);
      state.groupModifiers[id] = after;
      accepted.push({ ...structuredClone(impact), delta: after - before });
    } else {
      const person = state.protagonists.find(
        (person) => person.id === impact.target.id,
      );
      if (!person) continue;
      person.aiModifier = clamp(person.aiModifier, min, max);
      person.memory = person.memory.slice(-(MEMORY_LIMIT - 1)).map((entry) => ({
        ...entry,
        modifier: clamp(entry.modifier, min, max),
      }));
      let total =
        person.aiModifier +
        person.memory.reduce((sum, entry) => sum + entry.modifier, 0);
      // Dropping an old opposing memory must not expose an out-of-range accumulated effect.
      for (const memory of person.memory) {
        if (total > max && memory.modifier > 0) {
          const trim = Math.min(memory.modifier, total - max);
          memory.modifier -= trim;
          total -= trim;
        }
        if (total < min && memory.modifier < 0) {
          const trim = Math.min(-memory.modifier, min - total);
          memory.modifier += trim;
          total += trim;
        }
      }
      const applied = clamp(total + delta, min, max) - total;
      person.memory.push({
        id: uniqueId(state, `memory:${person.id}`),
        day: state.time.day,
        text: impact.memory ?? "Record d’una decisió sobre l’espai compartit.",
        modifier: applied,
        causeId: cause,
      });
      accepted.push({ ...structuredClone(impact), delta: applied });
    }
  }
  return accepted;
}

/** Both final and interim decisions are retained; only resolved=true removes the active conflict. */
export function applyResolution(
  state: GameState,
  conflict: Conflict,
  resolution: Resolution,
  balance: BalanceConfig = defaults,
): Resolution {
  if (
    state.resolvedConflicts.some(
      (entry) => entry.conflict.id === conflict.id && entry.resolution.resolved,
    )
  ) {
    return structuredClone(
      state.resolvedConflicts.find(
        (entry) =>
          entry.conflict.id === conflict.id && entry.resolution.resolved,
      )!.resolution,
    );
  }
  const applied: Resolution = {
    ...structuredClone(resolution),
    impacts: applyImpacts(state, resolution.impacts, conflict.id, balance),
    layerEffects: resolution.layerEffects
      .filter(
        (effect) =>
          Number.isFinite(effect.delta) &&
          Number.isFinite(effect.radius) &&
          Number.isInteger(effect.center.x) &&
          Number.isInteger(effect.center.y) &&
          effect.center.x >= 0 &&
          effect.center.y >= 0,
      )
      .map((effect) => ({
        ...structuredClone(effect),
        delta: clamp(
          effect.delta,
          balance.ai.minimumModifier,
          balance.ai.maximumModifier,
        ),
        radius: Math.max(0, Math.min(MAX_LAYER_RADIUS, effect.radius)),
      })),
  };
  state.resolvedConflicts.push({
    conflict: structuredClone(conflict),
    resolution: applied,
    day: state.time.day,
  });
  if (applied.resolved)
    state.activeConflicts = state.activeConflicts.filter(
      (active) => active.id !== conflict.id,
    );
  decision(state, "resolveConflict", applied.summary, applied.impacts);
  return applied;
}
