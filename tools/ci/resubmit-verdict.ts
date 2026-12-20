/** Pure helper for coord:tick: the newest `resubmit-gate: verdict ...` line of a resubmit.log / script output, or null. */
const VERDICT_RE = /^resubmit-gate: verdict (resubmitted|skipped|failed) \S.*$/;

export function lastVerdict(logText: string): string | null {
  const hits = logText.split('\n').map((l) => l.trim()).filter((l) => VERDICT_RE.test(l));
  return hits.length > 0 ? (hits[hits.length - 1] as string) : null;
}
