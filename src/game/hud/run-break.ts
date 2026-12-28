import type { RenderArcade } from '@core/index';

/**
 * Whether a Run press would break the active hero's stun right now. Only the sim can tell (a Super's stun, a held guard and
 * the rest are not in the view), and the view has no such read-out yet, so this takes it as optional and answers no while it
 * is absent: the HUD then keeps "Can't run: stunned" and never promises a break the sim would refuse.
 */
export interface RunBreakRead {
  readonly runBreakReady?: (id: number) => boolean;
}

/** The Run tile's words while the stun can be broken. */
export const RUN_BREAK_NOTE = 'Run: break free';

export function runBreakReady(ar: RenderArcade & RunBreakRead, id: number): boolean {
  return id >= 0 && ar.runBreakReady?.(id) === true;
}
