import type { SimEvent } from '@core/index';
import type { Layer } from './arcade-cues';
import { NOISE } from './white-noise';

/**
 * Synth cue model of Morblass's Rime Urchin (ideas/brainstorm/signature-slot3-morblass.md): an icy spine click when the
 * trap arms and a frosty shatter when it triggers. Pure data in the `Layer` format of `arcade-cues.ts`, fixed
 * descriptors, no randomness. Imports nothing from core at run time (type-only), so the chunk stays free of Vite's preload list.
 */
export interface UrchinCue {
  readonly layers: readonly Layer[];
}

/** Hero id of the owner (pinned; a test checks it against core's `URCHIN_OWNER`). */
export const URCHIN_OWNER = 'morblass';

/** `SimEventKind.trapArmed` / `trapTriggered` and `TrapKind.spike`, as numbers (a test checks them against core). */
export const URCHIN_ARMED = 71;
export const URCHIN_TRIGGERED = 72;
export const URCHIN_TRAP = 3;

/** Arm: a short, high, brittle spine click. */
export const URCHIN_ARM_CUE: UrchinCue = {
  layers: [[NOISE, 5200, 3000, 40, 0.18], [1, 2637, 3520, 70, 0.1, 10]],
};

/** Trigger: a glassy burst of ice that falls away into a low crack. */
export const URCHIN_SHATTER_CUE: UrchinCue = {
  layers: [[NOISE, 6000, 1200, 320, 0.3], [0, 2093, 784, 260, 0.14, 20], [2, 220, 90, 200, 0.2, 40]],
};

/** The cue for event `e` when it is Morblass's Spike (`heroOf` names the hero behind an entity id) and the Urchin flag `on` is set; else undefined. */
export function urchinCueOf(e: SimEvent, heroOf: (entity: number) => string | undefined, on: boolean): UrchinCue | undefined {
  if (!on || e['trap'] !== URCHIN_TRAP) return undefined;
  if (e.kind !== URCHIN_ARMED && e.kind !== URCHIN_TRIGGERED) return undefined;
  if (heroOf(e.sourceId) !== URCHIN_OWNER) return undefined;
  return e.kind === URCHIN_ARMED ? URCHIN_ARM_CUE : URCHIN_SHATTER_CUE;
}
