import type { Element } from '@core/index';

/**
 * World Tour hour of the day (ideas/done/archon-luminance-tour-view.md): view only, no sim number reads it. Each stage has an
 * hour with a light tint and a one-line hint naming an element. No fight is changed by it (`LUMINANCE_SIM_ON` is false), and
 * the hint says so: "scenery only".
 * Pure and deterministic: the hour is a function of the stage index. The tint is static, so reduced motion needs no special case.
 */
interface TourHour {
  readonly label: string;
  /** Clock hour, 0..23. */
  readonly clock: number;
  readonly favours: Element | undefined;
  /** CSS colour of the card's edge glow. */
  readonly tint: string;
  readonly hint: string;
}

const H = (label: string, clock: number, favours: Element, tint: string): TourHour => ({
  label,
  clock,
  favours,
  tint,
  hint: `${label}: the ${favours} hour (scenery only)`,
});

/** Eight hours, three apart, then the Void's eclipse. */
const HOURS: readonly TourHour[] = [
  H('Dawn', 6, 'air', 'rgb(255 190 150 / 0.38)'),
  H('Morning', 9, 'air', 'rgb(255 236 170 / 0.34)'),
  H('Noon', 12, 'fire', 'rgb(255 214 90 / 0.40)'),
  H('Afternoon', 15, 'fire', 'rgb(255 150 70 / 0.38)'),
  H('Dusk', 18, 'earth', 'rgb(190 80 110 / 0.40)'),
  H('Evening', 21, 'earth', 'rgb(90 70 150 / 0.42)'),
  H('Midnight', 0, 'water', 'rgb(40 70 170 / 0.45)'),
  H('Small hours', 3, 'water', 'rgb(60 120 160 / 0.40)'),
];

const ECLIPSE: TourHour = {
  label: 'Eclipse',
  clock: 12,
  favours: undefined,
  tint: 'rgb(10 0 20 / 0.60)',
  // Not "no element is favoured": the Void boss can call Eclipse weather, which favours void (`WEATHER_ELEMENTS`).
  hint: "Eclipse: the Void's hour (scenery only)",
};

/** The hour of stage `index` (0-based); the ninth stage, the Void, is always the eclipse. */
export function tourHour(index: number, location?: Element): TourHour {
  if (location === 'void') return ECLIPSE;
  return HOURS[((index % HOURS.length) + HOURS.length) % HOURS.length] as TourHour;
}
