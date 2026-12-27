import { LUMINANCE_SIM_ON, luminancePhaseIndexAt, type Element } from '@core/index';

/**
 * World Tour hour of the day (ideas/done/archon-luminance-tour-view.md): view only, no sim number reads it. Each stage has an
 * hour with a light tint and a one-line hint naming an element. While `LUMINANCE_SIM_ON` is false the hour is a function of
 * the stage index, changes no fight and the hint says so: "scenery only". While it is true the hour is the day phase the
 * fight starts in, read from the fight's match seed with the sim's own function (the Void fight has one too).
 * Pure and deterministic. The tint is static, so reduced motion needs no special case.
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

/** Eight hours, three apart and in the order of the sim's LUMINANCE_PHASES, then the Void's eclipse. */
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

/**
 * The hour of stage `index` (0-based): its own, or the eclipse for the ninth stage, the Void. With the day phase on and the
 * fight's match seed given, the phase at that fight's first tick instead.
 */
export function tourHour(index: number, location?: Element, fightSeed?: number, dayPhase: boolean = LUMINANCE_SIM_ON): TourHour {
  if (dayPhase && fightSeed !== undefined) {
    const hour = HOURS[luminancePhaseIndexAt(0, fightSeed)] as TourHour;
    return { ...hour, hint: hour.hint.replace(' (scenery only)', '') };
  }
  if (location === 'void') return ECLIPSE;
  return HOURS[((index % HOURS.length) + HOURS.length) % HOURS.length] as TourHour;
}
