import { DELAYED_HYPER_ENABLED, delayedHyperAllowed } from '../../data/arcade-delayed-hyper';
import { AssistPhase } from '../../sim/state';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView } from '../agent';
import { AI_NORMAL, type ArcadeAiLevel } from './arcade-ai-knobs';

/**
 * Delayed hyper chain (delayed-hyper-s4-ai-chain, design D12; DARK twice over: this knob and the sim's DELAYED_HYPER_ENABLED, both
 * false by default, so nothing changes). Own knob, kept here so arcade-ai-knobs.ts stays untouched.
 */
export const ARCADE_AI_HYPER_CHAIN_ON: boolean = false;

/** Fewest live combo hits before the AI chains (design D12 "combo >= a min"). A tuning ESTIMATE, not measured. */
export const ARCADE_AI_HYPER_CHAIN_MIN_COMBO = 2;

/**
 * Normal and Hard press a fresh Super while their own super runs, outside a freeze, with the foe stunned, a living bench partner, the
 * meter at one bar or more and a live combo of the minimum. The observation carries no link start (D12: no observation field), so the
 * window is left to the sim, which refuses a press outside it; the shared `delayedHyperAllowed` gets a tick count of 0. The press
 * needs a rising edge, so it is skipped while Super was held last tick. Integer maths, no draw, no memory.
 */
export function hyperChain(level: ArcadeAiLevel, a: ArcadeView, cmd: Command, aiOn: boolean = ARCADE_AI_HYPER_CHAIN_ON, simOn: boolean = DELAYED_HYPER_ENABLED): Command {
  if (!aiOn || !simOn || level < AI_NORMAL) return cmd;
  if (a.freeze !== 0 || a.oppStun <= 0 || a.combo < ARCADE_AI_HYPER_CHAIN_MIN_COMBO || (a.prevCmd & Cmd.super) !== 0) return cmd;
  const ok = delayedHyperAllowed({
    meter: a.meter,
    superActive: a.superActive,
    ticksSinceLinkStart: 0,
    hasLivingBench: a.partnerPm > 0,
    duringAssist: a.assist !== undefined && a.assist.own.phase !== AssistPhase.none,
  });
  return ok ? cmd | Cmd.super : cmd;
}
