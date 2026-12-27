import type { SimEvent } from '@core/index';

/** Banner label for a hyper chain link: HYPER x2 / x3, TEAM HYPER at three distinct heroes. */
export function hyperLabel(chain: readonly number[]): string {
  return new Set(chain).size >= 3 ? 'TEAM HYPER' : `HYPER x${String(chain.length)}`;
}

/**
 * Pure per-team hyper counter (view only). Fed every first-seen `superStarted`; an unchained one restarts the team's chain, a
 * chained one (payload `chained` 1, set by the sim only while DELAYED_HYPER_ENABLED) extends it and returns the label. Dark by
 * construction: with no chained events it never returns a label.
 */
export class HyperCounterView {
  private readonly chains = new Map<number, number[]>();

  /** Round start: every team's chain is dropped. */
  reset(): void { this.chains.clear(); }

  /** The team's last chain link did not happen (online rollback). */
  undo(team: number): void { this.chains.get(team)?.pop(); }

  /** The label to show for this `superStarted`, or undefined when it starts (or restarts) a chain. */
  onSuperStarted(e: SimEvent, team: number): string | undefined {
    const caster = e['caster'] ?? e.sourceId;
    if (e['chained'] !== 1) { this.chains.set(team, [caster]); return undefined; }
    const chain = [...(this.chains.get(team) ?? []), caster];
    this.chains.set(team, chain);
    return hyperLabel(chain);
  }
}
