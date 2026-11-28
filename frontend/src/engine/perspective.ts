import { colectivos } from '../config';
import type { Franja, GameState, Heatmap, MapData, Perspective } from '../core/contracts';
import { clamp, createSatisfactionEvaluator, protagonistModifier, protagonistNeeds, weightedSatisfaction } from './satisfaction';
import { defaultConfig, type EngineConfig } from './state';

export function perspectiveHeatmap(map: MapData, state: GameState, perspective: Perspective,
  period: Franja = state.time.period, config: EngineConfig = defaultConfig): Heatmap {
  const person = perspective.kind === 'protagonist' ? state.protagonists.find(person => person.id === perspective.id) : undefined;
  const group = perspective.kind === 'colectivo' ? (config.colectivos ?? colectivos).find(group => group.id === perspective.id) : undefined;
  if (!person && !group) throw new Error(`Unknown perspective: ${perspective.id}`);
  const effectivePeriod = group?.id === 'dones_nit' || person?.groupIds.includes('dones_nit') ? 'nit' : period;
  const evaluator = createSatisfactionEvaluator(map, state, effectivePeriod, config);
  const weights = person?.needs ?? group!.weights;
  const modifier = person ? protagonistModifier(person, config) : 0;
  return { layer: null, perspective: { ...perspective }, width: map.width, height: map.height,
    values: Array.from({ length: map.width * map.height }, (_, index) => {
      const cell = { x: index % map.width, y: Math.floor(index / map.width) };
      const needs = person ? protagonistNeeds(evaluator, person, cell, period, config) : evaluator.at(cell);
      return clamp(weightedSatisfaction(needs, weights) + modifier);
    }) };
}
