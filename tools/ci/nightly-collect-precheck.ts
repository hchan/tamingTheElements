// Pre-steps of the 02:00 collect-and-fix job: `nightly:claude-check` and `nightly:fix --dry-run`, run by the job itself so a broken claude
// (auth, PATH, env drift) or a broken fix prep shows in the log and in the nightly-fix status blockers before the fix loop starts.
// A failed pre-step never stops the job; it only makes the cause visible (one line each, redacted).
import { appendRunSafe } from './run-ledger-safe';
import { readFixStatus, writeFixStatus } from './nightly-fix-state';
import type { FixDeps } from './nightly-fix-types';
import { redact } from './redact';

export const PRECHECK_PREFIX = 'precheck:';
const TIMEOUT_MS = 5 * 60_000;

export const LINE_MAX = 300;

/** Bound a line to LINE_MAX; a trailing `[...]` suffix (the claude-env keys note) survives and the middle is trimmed. */
export function boundLine(line: string): string {
  if (line.length <= LINE_MAX) return line;
  const open = line.endsWith(']') ? line.lastIndexOf(' [') : -1;
  const suffix = open >= 0 ? line.slice(open) : '';
  if (suffix === '' || suffix.length > LINE_MAX / 2) return line.slice(0, LINE_MAX);
  return `${line.slice(0, LINE_MAX - suffix.length - 3)}...${suffix}`;
}

const lastLine = (s: string): string => boundLine(redact(s).split('\n').map((l) => l.trim()).filter(Boolean).slice(-1)[0] ?? '');

function step(d: FixDeps, name: string, cmd: string, args: string[]): string[] {
  const r = d.run(cmd, args, d.repo, d.env, TIMEOUT_MS);
  const ok = r.code === 0 && !r.timedOut;
  const line = lastLine(r.stdout) || lastLine(r.stderr) || `exit ${String(r.code)}${r.timedOut ? ' (timed out)' : ''}`;
  d.out(`nightly:precheck ${name}: ${ok ? 'OK' : 'FAILED'} ${line}\n`);
  return ok ? [] : [`${PRECHECK_PREFIX} ${name} failed: ${line}`];
}

/** The claude auth check under the launchd-like env (before collect, so green nights log it too). Returns blockers. */
export const claudeCheckStep = (d: FixDeps): string[] => step(d, 'claude-check', process.execPath, ['--import', 'tsx', 'tools/ci/nightly-claude-check.ts']);

/** `nightly:fix --dry-run` (needs the collected status, so it runs after collect and before the fix loop). Returns blockers. */
export const fixDryRunStep = (d: FixDeps): string[] => step(d, 'fix-dry-run', 'corepack', ['pnpm', 'nightly:fix', '--dry-run']);

/** Put the pre-step blockers into nightly-fix-status.json (a fresh needs-human status when the loop wrote none this run). */
export function recordPrecheckBlockers(d: FixDeps, sha: string, blockers: readonly string[], notBefore: string): void {
  if (blockers.length === 0) return;
  appendRunSafe(d.statusDir, { runId: `precheck-${sha.slice(0, 12)}-${d.now().toISOString()}`, kind: 'precheck', sha, startedAt: d.now().toISOString(), endedAt: d.now().toISOString(), verdict: 'red', code: 1, blockers: [...blockers], reason: blockers[0] ?? '' });
  const fx = readFixStatus(d.statusDir);
  if (fx && fx.finishedAt >= notBefore) {
    const { schema: _s, state, sha: fsha, finishedAt: _f, pushed, results, blockers: old, ...extra } = fx;
    writeFixStatus(d, fsha, [...results], pushed, [...blockers, ...old.filter((x) => !blockers.includes(x))], state, extra);
    return;
  }
  writeFixStatus(d, sha, [], false, [...blockers], 'needs-human');
}
