// Task 030 (D5, D8, H14): feedback after deciding — ▲▼ that stay 3 s, coins from shops, a one-line daily summary.
// Pure helpers (tested); app.ts wires them to the view and the notices.
import type { Building, ColectivoId, GameState, MapMarker } from '../core/contracts';
import { GROUP_LABELS } from '../ui/labels';

/** How long the ▲▼ of a confirmed decision stay over the homes and neighbours. */
export const AFTER_MARKERS_MS = 3000;
/** How often shops show a coin, and how many at most at once. */
export const COIN_EVERY_MS = 3500;
export const MAX_COINS = 8;

/** The forecast markers, kept after confirming (same cells and text, own ids). */
export function afterMarkers(forecast: readonly MapMarker[]): MapMarker[] {
  return forecast.filter(marker => marker.tone !== 'problem').map(marker => ({ ...marker, id: `after-${marker.id}` }));
}

/** Up to `max` open shops, picked with `random` (deterministic in tests). */
export function coinMarkers(buildings: readonly Building[], random: () => number, max = MAX_COINS): MapMarker[] {
  const shops = buildings.filter(building => building.zone === 'commercial' && building.occupancy > 0);
  const picked = new Set<number>();
  const count = Math.min(max, Math.max(1, Math.ceil(shops.length / 6)), shops.length);
  while (picked.size < count) picked.add(Math.floor(random() * shops.length) % shops.length);
  return [...picked].map(index => ({ id: `coin-${shops[index].uid}`, cell: shops[index].cell, text: '+€', tone: 'coin' as const,
    title: 'Aquest comerç ha cobrat' }));
}

export interface DaySnapshot { general: number; byGroup: Partial<Record<ColectivoId, number>>; money: number }

export function daySnapshot(state: GameState): DaySnapshot {
  return { general: state.happiness.general, byGroup: { ...state.happiness.byGroup }, money: state.money };
}

const signed = (value: number, digits = 0): string => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('ca-ES', { maximumFractionDigits: digits })}`;

/**
 * "Com ho estic fent?": one line with the biggest changes since yesterday — general happiness, the group that moved
 * most and the money. No mark or score: it describes, it does not grade.
 */
export function dailySummary(before: DaySnapshot, after: DaySnapshot): string {
  const general = after.general - before.general;
  let group: ColectivoId | null = null, groupDelta = 0;
  for (const id of Object.keys(after.byGroup) as ColectivoId[]) {
    const delta = (after.byGroup[id] ?? 0) - (before.byGroup[id] ?? 0);
    if (Math.abs(delta) > Math.abs(groupDelta)) { group = id; groupDelta = delta; }
  }
  const parts = [
    Math.abs(general) < 0.5 ? 'el benestar general es manté' : `benestar general ${general > 0 ? '▲' : '▼'} ${signed(general)}`,
  ];
  if (group && Math.abs(groupDelta) >= 1) parts.push(`${GROUP_LABELS[group]} ${groupDelta > 0 ? '▲' : '▼'} ${signed(groupDelta)}`);
  const money = after.money - before.money;
  if (Math.abs(money) >= 1) parts.push(`${signed(money)} €`);
  return `Com ho estic fent? Des d’ahir: ${parts.join(' · ')}.`;
}
