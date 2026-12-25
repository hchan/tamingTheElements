import type { SessionStats } from '@core/index';

export type LinkQuality = 'good' | 'fair' | 'poor';

type Stalls = Pick<SessionStats, 'updates' | 'stalls'> & Partial<Pick<SessionStats, 'pausedStalls'>>;

/** Round trip (ms) from which the link reads fair / poor. */
export const LINK_FAIR_RTT_MS = 100;
export const LINK_POOR_RTT_MS = 200;
/** Stall share of updates from which the link reads fair / poor. */
export const LINK_FAIR_STALL_SHARE = 0.01;
export const LINK_POOR_STALL_SHARE = 0.05;
/** Updates before the stall share counts at all (5 s of play). */
export const STALL_MIN_UPDATES = 250;

/** Samples the readout smooths over. */
export const RTT_WINDOW = 5;

/** Median of the latest round trips: one slow sample (a throttled background tab) never moves the grade. */
export function medianRtt(samples: readonly number[]): number | undefined {
  if (samples.length === 0) return undefined;
  const s = [...samples].sort((a, b) => a - b);
  return s[(s.length - 1) >> 1]; // lower middle: with 2 samples the faster one wins
}

/**
 * Share of updates that stalled for a missing input: the cost a player feels (rollbacks are normal and not counted). Waits for a
 * pause the opponent announced (hidden tab) are left out of both sides of the share.
 */
function stallRate(stats: Stalls | undefined): number {
  if (!stats) return 0;
  const paused = stats.pausedStalls ?? 0;
  const updates = stats.updates - paused;
  // Under 5 s of play (250 updates) one stall is noise, not a bad link.
  return updates >= STALL_MIN_UPDATES ? (stats.stalls - paused) / updates : 0;
}

/** Words for the link: round trip and stall share decide, the worse of the two wins. */
export function linkQuality(rttMs: number, stats?: Stalls): LinkQuality {
  const stalls = stallRate(stats);
  if (rttMs >= LINK_POOR_RTT_MS || stalls >= LINK_POOR_STALL_SHARE) return 'poor';
  if (rttMs >= LINK_FAIR_RTT_MS || stalls >= LINK_FAIR_STALL_SHARE) return 'fair';
  return 'good';
}

/** "Link: good, 48 ms" (words, not colour alone); "Link: measuring..." before the first answer (also for NaN, infinite or non-positive values). */
export function linkLine(rttMs: number | undefined, stats?: Stalls): string {
  if (rttMs === undefined || !(rttMs > 0) || !Number.isFinite(rttMs)) return 'Link: measuring...';
  return `Link: ${linkQuality(rttMs, stats)}, ${String(Math.round(rttMs))} ms`;
}
