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
