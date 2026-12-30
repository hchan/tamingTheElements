import { MagicSpell } from '@core/lazy-index';
import { orbsLine, swapSeconds } from './swap-notice';

/**
 * View-only refusal line for the bench-heal chord (elemental press with Down held, support-bench-heal.md). The sim has no
 * refusal event, so the reason comes from `RenderArcade.supportReadyIn` / `benchHealState`, as swap-notice.ts does for swaps.
 * Text, never colour alone.
 */
interface BenchHealView {
  /** Down was held, so the press is the partner chord. */
  readonly down: boolean;
  readonly hasPartner: boolean;
  /** The partner is already at its `restCap`. */
  readonly full: boolean;
  /** Game ticks left on the shared support pool (0 ready). */
  readonly readyIn: number;
  /** The team's magic pool in a match with magic on; undefined with it off. */
  readonly magic?: number | undefined;
  /** A wait of this many ticks or fewer is not named: the sim still runs the press. */
  readonly held?: number;
}

/** The refusal line for a bench-heal press, or undefined when it is not the chord or nothing would refuse it. */
export function benchHealNotice(v: BenchHealView): string | undefined {
  if (!v.down) return undefined;
  if (!v.hasPartner) return 'No partner to heal';
  if (v.readyIn > (v.held ?? 0)) return `Heal ready in ${swapSeconds(v.readyIn)}`;
  if (v.full) return 'Partner already at full rest health';
  // Last: `castBenchHeal` asks for the magic only after the pool and the partner's health.
  return v.magic === undefined ? undefined : orbsLine('Heal', MagicSpell.Heal, v.magic);
}
