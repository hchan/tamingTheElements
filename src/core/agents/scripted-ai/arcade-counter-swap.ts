import { COUNTER_SWAP_ENABLED, counterSwapAllowed } from '../../data/arcade-counter-swap';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView, ObservationView } from '../agent';
import { AI_NORMAL, ARCADE_AI_COUNTER_SWAP_ON, type ArcadeAiLevel } from './arcade-ai-knobs';

/**
 * Counter-swap use (counter-swap-ai-dark; DARK twice over: ARCADE_AI_COUNTER_SWAP_ON and the sim's COUNTER_SWAP_ENABLED, both false
 * by default, so nothing changes). Normal and Hard, in block-stun with the meter, a living bench partner and the tag cooldown
 * ready (`counterSwapAllowed`), tag out with Cmd.swap1. Integer maths, no draw, no memory.
 */
export function counterSwap(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, cmd: Command, aiOn: boolean = ARCADE_AI_COUNTER_SWAP_ON, simOn: boolean = COUNTER_SWAP_ENABLED): Command {
  if (!aiOn || !simOn || level < AI_NORMAL) return cmd;
  const ok = counterSwapAllowed({
    blockStunned: (a.selfBlockStun ?? 0) > 0,
    meter: a.meter,
    hasLivingBench: a.partnerPm >= 0,
    tagCooldownReady: a.tagIn === 0,
  });
  return ok ? cmd | Cmd.swap1 : cmd;
}
