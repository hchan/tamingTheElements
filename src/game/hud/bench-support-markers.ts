/**
 * Pure model of the bench portrait support markers (support slice E): a heart (heal), an arrow (boost) or a drop (cleanse)
 * on a benched hero's portrait, shape-coded (never colour alone) plus a number, with a static variant for reduced motion.
 * Driven by a small event shape defined here so it can be built and tested against fake events before the sim slices land.
 * No Phaser, no DOM, no sim state.
 */

export type SupportKind = 'heal' | 'boost' | 'cleanse';

/** One support effect landing on a bench slot. `amount` is HP for heal, percent for boost, statuses removed for cleanse. */
export interface BenchSupportEvent {
  readonly tick: number;
  readonly team: number;
  /** Bench slot index, 0-based. */
  readonly slot: number;
  readonly kind: SupportKind;
  readonly amount: number;
}

/** Glyph shape per kind (what the view draws); the shape alone identifies the kind. */
export const SUPPORT_SHAPES: Readonly<Record<SupportKind, 'heart' | 'arrow' | 'drop'>> = { heal: 'heart', boost: 'arrow', cleanse: 'drop' };

/** Screen-reader word per kind. */
export const SUPPORT_WORDS: Readonly<Record<SupportKind, string>> = { heal: 'healing', boost: 'boosted', cleanse: 'cleansed' };

/** How long a marker stays up, in ticks (50 Hz). */
export const MARKER_TICKS = 75;
/** Ticks of the pop-in and fade-out ramps (animated variant only). */
export const MARKER_RAMP_TICKS = 10;

/** Font px of the number beside a bench marker (was 10, too small for "+15%" at 1280x720) and the row pitch that keeps rows from touching. */
export const BENCH_LABEL_PX = 12;
export const BENCH_LABEL_ROW = 14;
/** Rough glyph advance of the label font, as a fraction of its px (digits, plus and percent in sans-serif). */
const LABEL_ADVANCE = 0.62;

/** Where marker `i`'s number goes on a chip: right-aligned at the chip's right edge, one row per marker, clear of the glyph column. */
export function markerLabelSlot(chip: { x: number; y: number; size: number }, i: number): { x: number; y: number; px: number } {
  return { x: chip.x + chip.size - 2, y: chip.y + 2 + i * BENCH_LABEL_ROW, px: BENCH_LABEL_PX };
}

/** Estimated width of a label at `BENCH_LABEL_PX`. */
export const labelWidth = (label: string): number => Math.ceil(label.length * BENCH_LABEL_PX * LABEL_ADVANCE);

export interface SupportMarker {
  readonly kind: SupportKind;
  readonly shape: 'heart' | 'arrow' | 'drop';
  /** The number drawn beside the glyph. */
  readonly label: string;
  readonly alpha: number;
  /** Glyph scale; 1 when static. */
  readonly scale: number;
  readonly ariaLabel: string;
}

const ORDER: readonly SupportKind[] = ['heal', 'boost', 'cleanse'];

/**
 * The markers to draw on one bench slot at `tick`: the newest live event of each kind (amounts of repeat events of the same
 * kind within the window add up), in a fixed heal, boost, cleanse order. Reduced motion gives alpha 1 and scale 1 for the
 * whole window (no pop, no fade).
 */
export function benchMarkers(events: readonly BenchSupportEvent[], team: number, slot: number, tick: number, reducedMotion: boolean): SupportMarker[] {
  const out: SupportMarker[] = [];
  for (const kind of ORDER) {
    let total = 0;
    let newest = -1;
    for (const e of events) {
      if (e.team !== team || e.slot !== slot || e.kind !== kind) continue;
      const age = tick - e.tick;
      if (age < 0 || age >= MARKER_TICKS) continue;
      total += e.amount;
      if (e.tick > newest) newest = e.tick;
    }
    if (newest < 0) continue;
    const age = tick - newest;
    let alpha = 1;
    let scale = 1;
    if (!reducedMotion) {
      const fadeIn = Math.min(1, (age + 1) / MARKER_RAMP_TICKS);
      const fadeOut = Math.min(1, (MARKER_TICKS - age) / MARKER_RAMP_TICKS);
      alpha = Math.min(fadeIn, fadeOut);
      scale = 0.75 + 0.25 * fadeIn;
    }
    const n = String(Math.round(total));
    out.push({
      kind, shape: SUPPORT_SHAPES[kind], label: kind === 'boost' ? `+${n}%` : n, alpha, scale,
      ariaLabel: `Bench ${String(slot + 1)} ${SUPPORT_WORDS[kind]} ${n}${kind === 'boost' ? ' percent' : ''}`,
    });
  }
  return out;
}
