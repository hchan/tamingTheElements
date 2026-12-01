/**
 * pingHint on the wire (ROOM_OPEN and LOBBY_ROWS) is the host's median round trip in units of PING_HINT_UNIT_MS, 1 to 255; 0 = unknown.
 * Estimate, not measured: the relay only forwards the byte. The list buckets it with `pingWord` (online-lobby-view.ts).
 */
export const PING_HINT_UNIT_MS = 10;
/** Up to 60 ms. */
export const PING_NEAR_MAX = 6;
/** Up to 150 ms. */
export const PING_FAIR_MAX = 15;

export function pingHintFromRtt(rttMs: number | undefined): number {
  if (rttMs === undefined || !(rttMs > 0)) return 0;
  return Math.min(255, Math.max(1, Math.ceil(rttMs / PING_HINT_UNIT_MS)));
}

export function pingBucket(hint: number): '' | 'Near' | 'Fair' | 'Far' {
  if (!(hint >= 1)) return '';
  return hint <= PING_NEAR_MAX ? 'Near' : hint <= PING_FAIR_MAX ? 'Fair' : 'Far';
}
