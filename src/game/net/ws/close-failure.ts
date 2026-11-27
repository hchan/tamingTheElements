/** Hint from a close code when no ERROR frame arrived (advisory in wire v3): 4003 update, 4011 resting; anything else is a network drop. (Structurally an `OnlineFailure`.) */
export function closeFailure(
  code: number | undefined,
): { readonly kind: 'update-needed' } | { readonly kind: 'resting'; readonly retryAfterSec: number } | { readonly kind: 'network' } {
  if (code === 4003) return { kind: 'update-needed' };
  if (code === 4011) return { kind: 'resting', retryAfterSec: 0 };
  return { kind: 'network' };
}

/** Close code 1006: the socket dropped with no close frame (proxy, sleep, flaky link). */
export const ABNORMAL_CLOSE = 1006;
/** First wait once 1006 repeats; doubles per further repeat (estimate, not measured). */
export const ABNORMAL_BASE_MS = 2000;

/**
 * Pure wait before reconnect try `n` (0-based, before jitter): the ladder step, the server hint (seconds) and, while 1006 closes
 * repeat (`abnormalStreak` >= 2), a bounded exponential 2 s, 4 s, 8 s ... Never above `maxMs`.
 */
export function reconnectDelayMs(n: number, hintSec: number, abnormalStreak: number, ladder: readonly number[], maxMs: number): number {
  const step = ladder[Math.min(n, ladder.length - 1)] ?? 0;
  const abnormal = abnormalStreak >= 2 ? ABNORMAL_BASE_MS * 2 ** Math.min(abnormalStreak - 2, 16) : 0;
  return Math.min(maxMs, Math.max(step, hintSec * 1000, abnormal));
}
