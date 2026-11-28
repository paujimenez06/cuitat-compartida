import type {
  CityContext,
  DecisionRecord,
  LayerSample,
} from "../core/contracts";
import type { Engine } from "../engine";
import { sampleLayers } from "../engine/layers";
import { cellKey } from "../civic/shared";

/** Up to ten distinct inhabited extremes for each requested layer (maximum thirty samples). */
export function buildContext(
  engine: Engine,
  escalations: readonly DecisionRecord[] = [],
): CityContext {
  const state = engine.state,
    grid = engine.computeLayers();
  const homes = [
    ...new Map(
      [
        ...state.buildings.filter((b) => b.residents > 0).map((b) => b.cell),
        ...state.protagonists.map((p) => p.home),
      ].map((cell) => [cellKey(cell), cell]),
    ).values(),
  ];
  const samples: LayerSample[] = homes.map((cell) => ({
    cell: { ...cell },
    values: sampleLayers(grid, [cell]),
  }));
  const chosen = new Map<string, LayerSample>();
  const extreme = (
    layer: "noise" | "light" | "cleanliness",
    descending: boolean,
  ): void => {
    [...samples]
      .sort(
        (a, b) =>
          (descending
            ? b.values[layer] - a.values[layer]
            : a.values[layer] - b.values[layer]) ||
          a.cell.y - b.cell.y ||
          a.cell.x - b.cell.x,
      )
      .slice(0, 10)
      .forEach((sample) => chosen.set(cellKey(sample.cell), sample));
  };
  extreme("noise", true);
  extreme("cleanliness", false);
  if (state.time.period === "nit" || state.time.period === "matinada")
    extreme("light", false);
  return structuredClone({
    time: state.time,
    milestone: state.milestone,
    population: state.buildings.reduce((sum, b) => sum + b.residents, 0),
    money: state.money,
    indicators: state.indicators,
    happiness: state.happiness,
    layerSamples: [...chosen.values()],
    recentDecisions: [...state.decisions, ...escalations].slice(-10),
    activeConflicts: state.activeConflicts,
  });
}
