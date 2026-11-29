/** Seasons of the year (from the calendar month) and their colour palettes. Pure, no Three.js. */

export type Season = 'primavera' | 'estiu' | 'tardor' | 'hivern';

export const SEASONS: Record<Season, { name: string; icon: string }> = {
  primavera: { name: 'Primavera', icon: '🌸' },
  estiu: { name: 'Estiu', icon: '☀️' },
  tardor: { name: 'Tardor', icon: '🍂' },
  hivern: { name: 'Hivern', icon: '❄️' },
};

/** Meteorological seasons: spring = March–May, summer = June–August, and so on. */
export function seasonOf(month: number): Season {
  if (month >= 3 && month <= 5) return 'primavera';
  if (month >= 6 && month <= 8) return 'estiu';
  if (month >= 9 && month <= 11) return 'tardor';
  return 'hivern';
}

const rgb = (color: number): [number, number, number] => [(color >> 16) & 255, (color >> 8) & 255, color & 255];
const hex = ([r, g, b]: [number, number, number]): number =>
  (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
const mix = (a: number, b: number, t: number): number => {
  const x = rgb(a), y = rgb(b);
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};

/** Leaves, lawns and hedges: colours where green clearly dominates. */
export function isFoliage(color: number): boolean {
  const [r, g, b] = rgb(color);
  return g > r + 8 && g > b + 4;
}

const AUTUMN = [0xc9822f, 0xb5532e, 0xd6a83a];

/** Colour remap for a season (null in spring: the models are drawn with spring colours). */
export function seasonTint(season: Season): ((color: number) => number) | null {
  if (season === 'primavera') return null;
  const cache = new Map<number, number>();
  return (color: number) => {
    let out = cache.get(color);
    if (out !== undefined) return out;
    if (!isFoliage(color)) out = season === 'hivern' ? mix(color, 0xdfe6ea, 0.12) : color;
    else if (season === 'estiu') out = mix(color, 0x9aa04a, 0.3);
    else if (season === 'tardor') out = mix(color, AUTUMN[color % AUTUMN.length], 0.6);
    else out = mix(color, 0x8e9285, 0.55);
    cache.set(color, out);
    return out;
  };
}

/** Multiplier for the ground texture: drier in summer, ochre in autumn, pale and frosty in winter. */
export const GROUND_TINT: Record<Season, number> = {
  primavera: 0xffffff,
  estiu: 0xf6e7b8,
  tardor: 0xe6c99a,
  hivern: 0xe4e8e8,
};
