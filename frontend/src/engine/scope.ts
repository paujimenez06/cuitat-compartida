import { colectivos as defaultColectivos } from '../config';
import { COLECTIVOS, type Building, type CatalogItem, type Franja, type GameState, type LayerId, type MapData, type NeedId } from '../core/contracts';
import { buildingEconomy, computeLandValue, type LandGrid } from './land';
import { computeLayers } from './layers';
import { RESIDENT_SHARES } from './population';
import { createSatisfactionEvaluator, NEED_IDS } from './satisfaction';
import { defaultConfig, type EngineConfig } from './state';

/** Task 014: what a tool reaches, before and after confirming, and why people are unhappy. Pure functions. */

const HIGH_IS_BAD: ReadonlySet<LayerId> = new Set(['noise', 'traffic']);

/** The layer a tool changes the most (|delta| × radius), opened automatically when the tool is chosen. */
export function primaryLayer(item: CatalogItem | null | undefined): LayerId | null {
  let best: LayerId | null = null, score = 0;
  for (const effect of item?.effects ?? []) {
    const value = Math.abs(effect.delta) * Math.max(1, effect.radius);
    if (value > score) { score = value; best = effect.layer; }
  }
  if (!best && item?.roadType) return 'traffic';
  return best;
}

/**
 * Difference of one layer between two states, in −100…100, oriented so that positive is better
 * for the neighbours (less noise and traffic, more light, cleanliness…).
 */
export function layerDifference(map: MapData, before: GameState, after: GameState, layer: LayerId, period: Franja,
  config: EngineConfig = defaultConfig): number[] {
  const a = computeLayers(map, before, period, config)[layer];
  const b = computeLayers(map, after, period, config)[layer];
  const sign = HIGH_IS_BAD.has(layer) ? -1 : 1;
  return Array.from(b, (value, i) => sign * (value - a[i]));
}

export interface ScopeSummary { homes: number; better: number; worse: number }

/** "Afecta 34 cases: 20 ▲ · 14 ▼": homes whose satisfaction changes by at least `threshold`. */
export function summarizeScope(buildings: Record<string, number>, threshold = 1): ScopeSummary {
  let better = 0, worse = 0;
  for (const delta of Object.values(buildings)) {
    if (delta >= threshold) better++;
    else if (delta <= -threshold) worse++;
  }
  return { homes: better + worse, better, worse };
}

export type ProblemId = NeedId | 'rent';
export interface ProblemCause { id: ProblemId; icon: string; text: string; score: number }
export interface HomeProblems { building: Building; causes: ProblemCause[] }

export const PROBLEM_TEXT: Record<ProblemId, { icon: string; text: string }> = {
  quiet: { icon: '🔊', text: 'Massa soroll' },
  safety: { icon: '🌑', text: 'Carrers foscos o poc segurs de nit' },
  cleanliness: { icon: '🗑️', text: 'Carrers bruts' },
  accessibility: { icon: '🚶', text: 'Voreres i accessos difícils' },
  mobility: { icon: '🚶', text: 'Massa trànsit per moure’s' },
  activity: { icon: '🏪', text: 'Poca vida i pocs serveis a prop' },
  rent: { icon: '💶', text: 'El lloguer és massa car' },
};

/**
 * The three main reasons a home is unhappy: each need's gap (100 − value) weighted by how much
 * its residents care about it (average of the groups' weights), plus the rent if they cannot pay it.
 */
export function homeProblems(map: MapData, state: GameState, config: EngineConfig = defaultConfig,
  options: { onlyBelow?: number; limit?: number; land?: LandGrid } = {}): HomeProblems[] {
  const homes = state.buildings.filter(building => building.zone === 'residential' && building.residents > 0
    && building.satisfaction < (options.onlyBelow ?? 101));
  if (!homes.length) return [];
  const profiles = config.colectivos ?? defaultColectivos;
  const weights = Object.fromEntries(NEED_IDS.map(id => [id, COLECTIVOS.reduce((sum, group) =>
    sum + RESIDENT_SHARES[group] * (profiles.find(profile => profile.id === group)?.weights[id] ?? 0), 0)])) as Record<NeedId, number>;
  const day = createSatisfactionEvaluator(map, state, state.time.period === 'nit' || state.time.period === 'matinada' ? 'tarda' : state.time.period, config);
  const night = createSatisfactionEvaluator(map, state, 'nit', config);
  const land = options.land ?? computeLandValue(map, state, config);
  const result = homes.map(building => {
    const needs = day.at(building.cell);
    const nightNeeds = night.at(building.cell);
    const causes: ProblemCause[] = NEED_IDS.map(id => {
      // Safety and quiet are lived at night; the rest during the day.
      const value = id === 'safety' || id === 'quiet' ? Math.min(needs[id], nightNeeds[id]) : needs[id];
      return { id, ...PROBLEM_TEXT[id], score: weights[id] * (100 - value) };
    });
    if (!buildingEconomy(building, land, state, config).canPay) causes.push({ id: 'rent', ...PROBLEM_TEXT.rent, score: 100 });
    causes.sort((a, b) => b.score - a.score);
    return { building, causes: causes.filter(cause => cause.score >= 5).slice(0, 3) };
  });
  result.sort((a, b) => a.building.satisfaction - b.building.satisfaction);
  return options.limit ? result.slice(0, options.limit) : result;
}
