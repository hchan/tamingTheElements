// Extra diagnostics for a failed fix-round claude call: first stderr line plus the auth probe verdict, both redacted (no secrets reach the log).
import { preflightBlocker, scrub } from './nightly-fix-logic';
import type { FixRun } from './nightly-fix-types';

/** `; stderr1: <first non-empty stderr line>; auth: ok|FAILED` for the blocker text. `probe` runs the cheap auth call. */
export function claudeExitDiag(r: Pick<FixRun, 'stderr'>, probe: () => FixRun): string {
  const first = scrub(r.stderr.split('\n').map((l) => l.trim()).find(Boolean) ?? '').slice(0, 160);
  const auth = preflightBlocker(probe()) === '' ? 'ok' : 'FAILED (re-authenticate claude)';
  return `${first ? `; stderr1: ${first}` : ''}; auth: ${auth}`;
}
