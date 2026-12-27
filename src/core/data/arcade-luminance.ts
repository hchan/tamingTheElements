import type { Element } from './elements';

/**
 * Luminance LUT (ideas/brainstorm/archon-luminance-sim-slot.md): an integer day cycle driven by the tick and a per-element
 * damage table in per mille. The sim reads it only behind `LUMINANCE_SIM_ON` (sim/systems/arcade/luminance.ts, dark), which
 * adds a start phase drawn from the match seed; `luminancePhaseAt` here counts from dawn. Phase names and favoured elements
 * match the World Tour hours (`src/game/app/tour-hour.ts`). Integers only, no trig.
 */

/** Ticks one phase lasts (15 s at 50 Hz). */
export const LUMINANCE_PHASE_TICKS = 750;

export const LUMINANCE_PHASES = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'evening', 'midnight', 'smallHours'] as const;
export type LuminancePhase = (typeof LUMINANCE_PHASES)[number];

/** Ticks of the whole cycle. */
export const LUMINANCE_CYCLE_TICKS = LUMINANCE_PHASE_TICKS * LUMINANCE_PHASES.length;

/** Damage per mille of the favoured element, the element opposed to it, and everyone else (void is never favoured). */
export const LUMINANCE_FAVOURED_PM = 1100;
export const LUMINANCE_OPPOSED_PM = 950;
export const LUMINANCE_NEUTRAL_PM = 1000;

/** The element each phase favours (the same pairing as the World Tour hours). */
export const LUMINANCE_FAVOURS: Readonly<Record<LuminancePhase, Element>> = {
  dawn: 'air',
  morning: 'air',
  noon: 'fire',
  afternoon: 'fire',
  dusk: 'earth',
  evening: 'earth',
  midnight: 'water',
  smallHours: 'water',
};

const OPPOSED: Readonly<Partial<Record<Element, Element>>> = { fire: 'water', water: 'fire', air: 'earth', earth: 'air' };

/** Column order of the LUMINANCE_PM rows. */
const ELEMENT_ORDER: readonly Element[] = ['fire', 'air', 'earth', 'water', 'void'];

/** Damage pm per phase (row) and element (column, in ELEMENT_ORDER), built from the three constants above. */
export const LUMINANCE_PM: Readonly<Record<LuminancePhase, readonly number[]>> = Object.fromEntries(
  LUMINANCE_PHASES.map((p) => [
    p,
    ELEMENT_ORDER.map((e) =>
      e === LUMINANCE_FAVOURS[p] ? LUMINANCE_FAVOURED_PM : e === OPPOSED[LUMINANCE_FAVOURS[p]] ? LUMINANCE_OPPOSED_PM : LUMINANCE_NEUTRAL_PM,
    ),
  ]),
) as unknown as Record<LuminancePhase, readonly number[]>;

/** The phase at game tick `tick`; the cycle wraps, negative ticks wrap too. */
export function luminancePhaseAt(tick: number): LuminancePhase {
  const t = ((Math.floor(tick) % LUMINANCE_CYCLE_TICKS) + LUMINANCE_CYCLE_TICKS) % LUMINANCE_CYCLE_TICKS;
  return LUMINANCE_PHASES[Math.floor(t / LUMINANCE_PHASE_TICKS)] as LuminancePhase;
}

/** Damage per mille of an `element` attacker in `phase`. */
export function luminancePm(phase: LuminancePhase, element: Element): number {
  return LUMINANCE_PM[phase][ELEMENT_ORDER.indexOf(element)] ?? LUMINANCE_NEUTRAL_PM;
}
