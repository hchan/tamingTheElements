/**
 * Nightly collect: re-stamp measured per-spec seconds from the run's Playwright results, and print the measured total against the target.
 * Pure functions here; nightly-e2e.ts `collect` wires them (proposal file in the status dir, never an edit of the tracked file: a dirty main checkout can block the push).
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeDurations, renderDurations, summarize, type PwResults } from './e2e-durations';
import type { Durations } from './touched-specs';

/** Full/important e2e target (owner 2026-12-20: 15-30 min; the upper end in seconds). */
export const E2E_TARGET_SEC = 1800;

/**
 * Merge-only re-stamp: only specs that ran in `res` change, a spec that measured 0 s or 0 tests keeps its recorded row (never lowered to 0),
 * and a spec absent from `old` is added with at least 1 s. Returns the new file text and one summary line.
 */
export function restamp(old: Durations, res: PwResults, meta: { source: string; sha: string; recordedAt: string }): { next: Durations; text: string; line: string; measuredSec: number } {
  const ran = summarize(res, meta, Object.entries(old.specs).filter(([, v]) => v.upperBound).map(([k]) => k));
  let measuredSec = 0;
  let changed = 0;
  const usable: Durations['specs'] = {};
  for (const [k, v] of Object.entries(ran.specs)) {
    measuredSec += v.sec;
    const o = old.specs[k];
    if (v.sec <= 0 || v.tests <= 0) {
      if (o) continue; // never lower a recorded spec to 0
      usable[k] = { ...v, sec: Math.max(v.sec, 1) };
    } else usable[k] = { ...v, ...(o?.srcTests === undefined ? {} : { srcTests: o.srcTests }) };
    if (!o || o.sec !== usable[k]!.sec) changed++;
  }
  const next = mergeDurations(old, { ...ran, specs: usable });
  const line = `e2e-durations: re-stamped ${String(changed)} of ${String(Object.keys(ran.specs).length)} specs that ran (measured; merge-only, none lowered to 0)`;
  return { next, text: renderDurations(next), line, measuredSec };
}

/** One line: measured total seconds of the tier against the target. Always labelled measured. */
export function targetLine(tier: string, measuredSec: number, targetSec: number = E2E_TARGET_SEC): string {
  const verdict = measuredSec <= targetSec ? 'within' : `over by ${String(measuredSec - targetSec)} s`;
  return `${tier} tier: ${String(measuredSec)} s measured (${(measuredSec / 60).toFixed(1)} min) vs ${String(targetSec)} s target: ${verdict}`;
}

/** Collect step: write the re-stamp proposal into the status dir and print its line plus the target line. Never throws (no results or unreadable durations: skipped). */
export function collectRestamp(repo: string, statusDir: string, resultsPath: string, sha: string, tier: string, now: Date, out: (line: string) => void, publish?: RefreshRun): void {
  try {
    const raw = JSON.parse(readFileSync(resultsPath, 'utf8')) as PwResults;
    const old = JSON.parse(readFileSync(join(repo, 'tools/ci/e2e-durations.json'), 'utf8')) as Durations;
    const rs = restamp(old, raw, { source: 'nightly', sha: sha.slice(0, 7), recordedAt: now.toISOString() });
    const proposal = join(statusDir, 'e2e-durations.restamped.json');
    writeFileSync(proposal, rs.text);
    out(`${rs.line}; proposal: ${proposal}`);
    out(targetLine(tier, rs.measuredSec));
    const queued = publish ? publishRestamp(repo, proposal, sha, publish, now) : undefined;
    if (queued) out(queued);
  } catch { /* advisory */ }
}

/** Real git runner for the nightly collect (60 s timeout per call). */
export const spawnRun: RefreshRun = (c, a, cwd) => { const r = spawnSync(c, a, { cwd, encoding: 'utf8', timeout: 60_000 }); return { code: r.status ?? 1, stdout: r.stdout }; };

export type RefreshRun = (cmd: string, args: string[], cwd: string) => { code: number; stdout: string };

/**
 * Turns the restamp proposal into a ready branch (never a commit on main, never a push): `git worktree add -b` off main, the proposal copied in, one commit.
 * Returns the command that queues it (mq-add owns the merge), or undefined when nothing changed or a git step failed. The caller prints the line.
 */
export function publishRestamp(repo: string, proposalPath: string, sha: string, run: RefreshRun, now: Date): string | undefined {
  const branch = `e2e-durations-refresh-${now.toISOString().slice(0, 10)}-${sha.slice(0, 7)}`;
  const wt = join(repo, '.scratch', branch);
  const proposal = readFileSync(proposalPath, 'utf8');
  if (readFileSync(join(repo, 'tools/ci/e2e-durations.json'), 'utf8') === proposal) return undefined;
  if (run('git', ['worktree', 'add', '-b', branch, wt, 'main'], repo).code !== 0) return undefined;
  writeFileSync(join(wt, 'tools/ci/e2e-durations.json'), proposal);
  const msg = `Refresh e2e-durations sec from the nightly full run (${sha.slice(0, 7)})\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`;
  if (run('git', ['add', 'tools/ci/e2e-durations.json'], wt).code !== 0) return undefined;
  if (run('git', ['-c', 'commit.gpgsign=false', 'commit', '-q', '-m', msg], wt).code !== 0) return undefined;
  return `e2e-durations: refreshed sec on branch ${branch}; queue it with: corepack pnpm exec tsx tools/ci/mq-add.ts ${branch} "Merge e2e-durations refresh (${sha.slice(0, 7)})"`;
}
