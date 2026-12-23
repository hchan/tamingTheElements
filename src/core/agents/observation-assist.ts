import { AssistEnd } from '../data/arcade';
import { assistRowFor, type AssistKind } from '../data/arcade-assist';
import { CHARACTERS } from '../data/characters';
import { ASSIST_E, AssistE, EntityFlag, EntityKind, MAX_ENTITIES } from '../sim/state';
import { assistView, type AssistTeamView } from '../sim/view-assist';
import type { SimState } from '../sim/state';

/** What an agent may see of the assist block for one side (FUN-DESIGN 2.31b): its own team and the opponent's. */
export interface AssistObservation {
  readonly own: AssistTeamView;
  readonly opponent: AssistTeamView;
  /** The own team may call an assist now (no assist active, cooldown over). */
  readonly canCall: boolean;
  /** Kind of the variant the own team would call (its first living bench hero's); absent when there is no such hero. */
  readonly kind?: AssistKind;
}

/** Kind of the assist variant `team` would call now: the lowest-id living benched hero's variant row (its alpha row when it lacks the variant). */
export function calledAssistKind(s: SimState, team: number): AssistKind | undefined {
  for (let id = 0; id < MAX_ENTITIES; id++) {
    const f = s.flags[id] ?? 0;
    if ((f & (EntityFlag.alive | EntityFlag.dead | EntityFlag.benched)) !== (EntityFlag.alive | EntityFlag.benched)) continue;
    if (s.kind[id] !== EntityKind.character || s.team[id] !== team) continue;
    const hero = CHARACTERS[s.defId[id] ?? 0]?.id ?? '';
    const variant = s.assist[id * ASSIST_E + AssistE.variant] ?? 0;
    return (assistRowFor(hero, variant) ?? assistRowFor(hero, 0))?.kind;
  }
  return undefined;
}

/** Assist view for `side`; undefined (neutral, like `ObservationView.arcade` in Classic) when the block is absent. Read-only. */
export function assistObservation(s: SimState, side: 0 | 1): AssistObservation | undefined {
  const v = assistView(s);
  const own = v[side];
  const opponent = v[side === 0 ? 1 : 0];
  if (own === undefined || opponent === undefined) return undefined;
  const kind = calledAssistKind(s, side);
  return { own, opponent, canCall: own.phase === 0 && own.readyIn === 0, ...(kind !== undefined && { kind }) };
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
