import { AssistEnd } from '../data/arcade';
import { assistView, type AssistTeamView } from '../sim/view-assist';
import type { SimState } from '../sim/state';

/** What an agent may see of the assist block for one side (FUN-DESIGN 2.31b): its own team and the opponent's. */
export interface AssistObservation {
  readonly own: AssistTeamView;
  readonly opponent: AssistTeamView;
  /** The own team may call an assist now (no assist active, cooldown over). */
  readonly canCall: boolean;
}

/** Assist view for `side`; undefined (neutral, like `ObservationView.arcade` in Classic) when the block is absent. Read-only. */
export function assistObservation(s: SimState, side: 0 | 1): AssistObservation | undefined {
  const v = assistView(s);
  const own = v[side];
  const opponent = v[side === 0 ? 1 : 0];
  if (own === undefined || opponent === undefined) return undefined;
  return { own, opponent, canCall: own.phase === 0 && own.readyIn === 0 };
}

/** Name of an `assistEnded` reason (an `AssistEnd` value) for logs and agent traces. */
export const ASSIST_END_NAMES: Readonly<Record<(typeof AssistEnd)[keyof typeof AssistEnd], string>> = {
  [AssistEnd.left]: 'left',
  [AssistEnd.hit]: 'hit',
  [AssistEnd.koSwap]: 'koSwap',
  [AssistEnd.roundReset]: 'roundReset',
};

/** `ASSIST_END_NAMES` lookup; 'unknown' for a value outside the table. */
export function assistEndName(reason: number): string {
  return (ASSIST_END_NAMES as Readonly<Record<number, string>>)[reason] ?? 'unknown';
}
