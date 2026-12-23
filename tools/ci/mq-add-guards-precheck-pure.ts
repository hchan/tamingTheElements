/**
 * Pure part of the mq-add touched-guards precheck (tools/ci/mq-add-guards-precheck.ts, exit 84 = MQ_ADD_TOUCHED_GUARDS).
 * Four rows rolled back on 2026-12-23 (rc 7) on tests/repo guards that run in seconds; mq-add now runs the guards mapped to the
 * branch's changed files (tools/ci/guards-for-files.ts) plus the always-run list before queueing.
 */
export const ALWAYS_GUARDS: readonly string[] = [
  'tests/repo/touched-specs.test.ts',
  'tests/repo/dev-url-switches-doc.test.ts',
  'tests/repo/e2e-inline-raf-guard.test.ts',
  'tests/repo/e2e-durations-sync-src-tests.test.ts',
];

/** Sorted, de-duplicated guard list: the always-run guards plus the mapped ones. */
export function guardList(mapped: readonly string[]): string[] {
  return [...new Set([...ALWAYS_GUARDS, ...mapped.filter(Boolean)])].sort();
}

export type GuardRun = { timedOut: boolean; exitCode: number; output: string };

/** Failing test lines (" FAIL  file > name") from a vitest default-reporter output, de-duplicated. */
export function failingTests(output: string): string[] {
  const out = new Set<string>();
  for (const line of output.split('\n')) {
    const m = /^\s*FAIL\s+(?:(?!\S*\.test\.ts)\S+\s+)?(.+?)\s*$/.exec(line);
    if (m && /\.test\.ts/.test(m[1] ?? '')) out.add((m[1] ?? '').trim());
  }
  return [...out];
}

/** Refusal text for a red run, or undefined (green, or a timeout: a slow run never blocks queueing). */
export function guardsRefusal(branch: string, run: GuardRun): string | undefined {
  if (run.timedOut || run.exitCode === 0) return undefined;
  const names = failingTests(run.output);
  const list = names.length > 0 ? names.map((n) => `  ${n}`).join('\n') : '  (no FAIL line parsed; run the guards by hand)';
  return `mq-add: REFUSED ${branch}: tests/repo guards for its changed files are red (merge:queue would roll it back with rc=7):\n${list}\nFix them and re-run (MQ_ADD_SKIP_GUARDS=1 skips this check).`;
}
