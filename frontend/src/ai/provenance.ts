// Task 031 (JURAT E1): what each AI text was based on. Built from the request the game already sends,
// so "Per què?" shows exactly the data the AI saw. Pure functions, tested.
import type { AiProvenance, Cell, CityContext, ColectivoId, Conflict, LayerChange, LayerId, LayerValues, Protagonist, ResponseSource } from "../core/contracts";

const LAYERS: readonly LayerId[] = ["noise", "light", "activity", "cleanliness", "accessibility", "traffic"];

/** The `count` layers furthest from the neutral 50, rounded. */
export function extremeLayers(values: Partial<LayerValues>, count = 3): AiProvenance["layers"] {
  return LAYERS.filter((layer) => Number.isFinite(values[layer]))
    .map((layer) => ({ layer, value: Math.round(values[layer]!) }))
    .sort((a, b) => Math.abs(b.value - 50) - Math.abs(a.value - 50) || LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer))
    .slice(0, count);
}

/** Layers where "more" is the notable side (noise, people, cars); for the rest, "less" is (darkness, dirt, barriers). */
const HIGH_IS_NOTABLE = new Set<LayerId>(["noise", "activity", "traffic"]);

/**
 * What stands out around a place: within `radius` cells, the highest noise, activity and traffic,
 * and the lowest light, cleanliness and accessibility. A conflict is about the surroundings, not one cell.
 */
export function zoneValues(grid: { width: number; height: number } & Record<LayerId, ArrayLike<number>>, center: Cell, radius = 4): LayerValues {
  const result = {} as LayerValues;
  for (const layer of LAYERS) {
    let best: number | null = null;
    for (let y = Math.max(0, center.y - radius); y <= Math.min(grid.height - 1, center.y + radius); y++)
      for (let x = Math.max(0, center.x - radius); x <= Math.min(grid.width - 1, center.x + radius); x++) {
        if (Math.hypot(x - center.x, y - center.y) > radius) continue;
        const value = grid[layer][y * grid.width + x];
        if (best === null || (HIGH_IS_NOTABLE.has(layer) ? value > best : value < best)) best = value;
      }
    result[layer] = best ?? 50;
  }
  return result;
}

/** The player's last decision (incidents are things that happened, not decisions). */
const lastDecision = (context: CityContext | null): string | null =>
  [...(context?.recentDecisions ?? [])].reverse().find((decision) => !decision.kind.startsWith("incident"))?.summary ?? null;

/**
 * A conflict: the layers at its place (`zone`, measured by the engine when it opens; otherwise the request sample
 * closest to it), the player's last decision and its groups.
 */
export function conflictProvenance(conflict: Conflict, source: ResponseSource, context: CityContext | null, zone?: Partial<LayerValues>): AiProvenance {
  const samples = context?.layerSamples ?? [];
  const nearest = [...samples].sort((a, b) =>
    Math.hypot(a.cell.x - conflict.cell.x, a.cell.y - conflict.cell.y) - Math.hypot(b.cell.x - conflict.cell.x, b.cell.y - conflict.cell.y))[0];
  const values = zone ?? nearest?.values;
  return { source, layers: values ? extremeLayers(values) : [], decision: lastDecision(context), groups: [...conflict.groupIds] };
}

/** Reactions: the layers that changed most at the neighbours' homes (value after the change), the change, their groups. */
export function reactionsProvenance(source: ResponseSource, changes: readonly LayerChange[], change: string,
  people: readonly Pick<Protagonist, "groupIds">[]): AiProvenance {
  const moved = new Map<LayerId, { delta: number; value: number }>();
  for (const entry of changes)
    for (const layer of LAYERS) {
      const delta = (entry.after[layer] ?? 50) - (entry.before[layer] ?? 50);
      if (Math.abs(delta) > Math.abs(moved.get(layer)?.delta ?? 0)) moved.set(layer, { delta, value: entry.after[layer] ?? 50 });
    }
  const layers = [...moved.entries()].filter(([, entry]) => Math.abs(entry.delta) >= 1)
    .sort((a, b) => Math.abs(b[1].delta) - Math.abs(a[1].delta)).slice(0, 3)
    .map(([layer, entry]) => ({ layer, value: Math.round(entry.value) }));
  const groups = [...new Set(people.flatMap((person) => person.groupIds))] as ColectivoId[];
  return { source, layers, decision: change || null, groups };
}

/** Feed and chronicle: the most extreme values of the city sample and the last decision. */
export function contextProvenance(source: ResponseSource, context: CityContext | null): AiProvenance {
  const sample = (context?.layerSamples ?? []).flatMap((entry) => extremeLayers(entry.values, 6));
  const best = new Map<LayerId, number>();
  for (const { layer, value } of sample)
    if (!best.has(layer) || Math.abs(value - 50) > Math.abs(best.get(layer)! - 50)) best.set(layer, value);
  return { source, layers: extremeLayers(Object.fromEntries(best)), decision: lastDecision(context), groups: [] };
}
