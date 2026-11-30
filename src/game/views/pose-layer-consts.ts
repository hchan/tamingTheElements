import { EntityFlag } from '@core/index';
import type { Action } from '../assets/sheet-spec';

/** Tuning constants of the pose layer (split out of `pose-layer.ts`, no behaviour change). */

export const SUPER_CHARGE_MS = 700;
export const CHARGE_MS = 220;
export const DEAD_OR_BENCHED = EntityFlag.benched | EntityFlag.dead;
/** Sheet row for each transient `PoseKind`. */
export const KIND_ACTION: readonly Action[] = ['idle', 'cast', 'hurt', 'dash', 'tagIn', 'victory'];
export const GUARD_ROW_MS = 140;
/** Render-only extra pose hold when a lunge connects (ms), on top of the strength hold. */
export const LUNGE_HOLD_MS = 25;
/** A second hit from the same Hurricane within this wall-ms gap is a repeat pulse (pulses come every 500 ms): no pose hold. */
export const HURRICANE_REPEAT_MS = 1500;
/** Distance (px) between lunge afterimages. */
export const AFTER_GAP_PX = 16;
