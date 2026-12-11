import {
  AI_HARD, ARCADE_AI_FATIGUE_FLOOR_PM, ARCADE_AI_FATIGUE_STEP_PM, ARCADE_AI_HARD_EASE_ON, ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM,
  ARCADE_AI_HARD_EASED_KNOBS, ARCADE_AI_KNOBS, type ArcadeAiLevel,
} from './arcade-ai-knobs';

/** The knob row for `level`: ARCADE_AI_KNOBS, with Hard swapped for the eased row while ARCADE_AI_HARD_EASE_ON is set. */
export function knobsFor(level: ArcadeAiLevel): readonly [number, number, number, number, number, number, number, number] {
  return level === AI_HARD && ARCADE_AI_HARD_EASE_ON ? ARCADE_AI_HARD_EASED_KNOBS : ARCADE_AI_KNOBS[level];
}

/** The defence fatigue floor (pm) for `level`, honouring the Hard ease flag. */
export function fatigueFloor(level: ArcadeAiLevel): number {
  return level === AI_HARD && ARCADE_AI_HARD_EASE_ON ? ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM : ARCADE_AI_FATIGUE_FLOOR_PM[level];
}

/** `fatigueScale` through `fatigueFloor`: the plan scale (pm of 1000) after `n` consecutive defended threats. */
export function easedFatigueScale(level: ArcadeAiLevel, n: number): number {
  return Math.max(fatigueFloor(level), 1000 - ARCADE_AI_FATIGUE_STEP_PM * n);
}
