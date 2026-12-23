import type { RelayEvent } from '../../../src/core/relay';
import { DISCONNECT_GRACE_MS } from '../../../src/core/relay/constants';

/** The part of the online-result rig the sweep helper needs (tests/e2e/online-result.spec.ts `Rig`). */
export interface SweepRig {
  readonly sweep: () => Promise<void>;
  readonly events: readonly RelayEvent[];
  /** Optional: the match records as JSON (live, disc, gone, results), named in the failure so the next red shows which guard skipped the sweep. */
  readonly dump?: () => Promise<string>;
  /** Added to the relay's clock (ms). */
  skewMs: number;
}

const goneCount = (rig: SweepRig): number => rig.events.filter((e) => e.kind === 'peer-gone').length;

/**
 * Moves the relay clock past the disconnect grace and sweeps until a peer-gone event shows (the production relay sweeps on a timer every few seconds, it never sweeps once).
 * Why not one skew and one sweep (nightly reds 2026-12-22/23, `relay peer-gone` expected 1, got 0): a disconnect the relay records after the skew (a socket close that reaches the
 * relay late on a loaded runner) is stamped with the skewed time, so the grace restarts from it and the single sweep finds nothing; each round here skews again, so the next sweep
 * is past that stamp. Returns the number of rounds used; throws when no event shows within `rounds`.
 */
export async function sweepPastGrace(rig: SweepRig, rounds = 5, pauseMs = 200): Promise<number> {
  for (let i = 1; i <= rounds; i++) {
    rig.skewMs += DISCONNECT_GRACE_MS + 1000;
    await rig.sweep();
    if (goneCount(rig) > 0) return i;
    await new Promise((r) => setTimeout(r, pauseMs));
  }
  const kinds = rig.events.map((e) => e.kind).join(',');
  const rec = rig.dump === undefined ? 'n/a' : await rig.dump();
  throw new Error(`no peer-gone event after ${String(rounds)} sweeps past the grace; relay events [${kinds}]; match records ${rec}`);
}
