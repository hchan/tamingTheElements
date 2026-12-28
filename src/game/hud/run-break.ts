import type { RenderArcade } from '@core/index';

/** The Run tile's words while the stun can be broken. */
export const RUN_BREAK_NOTE = 'Run: break free';

/** Whether a Run press would break the active hero's stun right now (the sim's own test); no with no active hero. */
export function runBreakReady(ar: RenderArcade, id: number): boolean {
  return id >= 0 && ar.runBreakReady(id);
}
