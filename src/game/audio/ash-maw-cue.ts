import type { Layer } from './arcade-cues';
import { NOISE } from './white-noise';

/**
 * Synth cues of Ashen Maw (Sindarosa slot 3, ideas/brainstorm/signature-slot3-sindarosa.md): a muffled ash crunch when it is planted
 * and a jaw snap plus ember hiss when it bites ("a bite, not a blast": short, dry, no boom). Pure data in the `Layer` format of
 * `arcade-cues.ts`; not hooked up yet (the hook-up waits for the grave-tusks cue branch). Type-only import: no core value at run time.
 */
export const MAW_OWNER = 'sindarosa';

/** `SimEventKind.trapPlaced` and `trapTriggered`, as numbers (pinned by arcade-cues.test.ts through KIND_CUES). */
export const MAW_PLACED = 70;
export const MAW_TRIGGERED = 72;
/** `TrapKind.spike` and `TrapReason.overlap`. */
const TRAP_SPIKE = 3;
const REASON_OVERLAP = 0;

/** Plant: a muffled ash crunch, a low soft thud under dry grit. */
export const MAW_PLANT: readonly Layer[] = [[NOISE, 700, 220, 120, 0.22], [0, 130, 70, 100, 0.25, 20]];
/** Bite: a sharp jaw snap, then an ember hiss trailing off. */
export const MAW_BITE: readonly Layer[] = [[2, 260, 90, 60, 0.45], [NOISE, 3000, 900, 70, 0.3, 10], [NOISE, 4200, 1800, 260, 0.14, 50]];

export type MawEvent = { readonly kind: number; readonly sourceId: number } & Readonly<Record<string, number>>;

/** The Ash Maw cue of `e`, or undefined. Only Sindarosa's Spike (planted, or bitten by overlap) sounds, and only with `on` (ASH_MAW_ENABLED). */
export function mawCueOf(e: MawEvent, heroOf: (id: number) => string | undefined, on: boolean): readonly Layer[] | undefined {
  if (!on || e['trap'] !== TRAP_SPIKE || heroOf(e.sourceId) !== MAW_OWNER) return undefined;
  if (e.kind === MAW_PLACED) return MAW_PLANT;
  if (e.kind === MAW_TRIGGERED && e['reason'] === REASON_OVERLAP) return MAW_BITE;
  return undefined;
}
