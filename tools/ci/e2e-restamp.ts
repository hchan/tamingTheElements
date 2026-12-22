/**
 * Nightly collect: re-stamp measured per-spec seconds from the run's Playwright results, and print the measured total against the target.
 * Pure functions here; nightly-e2e.ts `collect` wires them (proposal file in the status dir, never an edit of the tracked file: a dirty main checkout can block the push).
 */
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
export function collectRestamp(repo: string, statusDir: string, resultsPath: string, sha: string, tier: string, now: Date, out: (line: string) => void): void {
  try {
    const raw = JSON.parse(readFileSync(resultsPath, 'utf8')) as PwResults;
    const old = JSON.parse(readFileSync(join(repo, 'tools/ci/e2e-durations.json'), 'utf8')) as Durations;
    const rs = restamp(old, raw, { source: 'nightly', sha: sha.slice(0, 7), recordedAt: now.toISOString() });
    const proposal = join(statusDir, 'e2e-durations.restamped.json');
    writeFileSync(proposal, rs.text);
    out(`${rs.line}; proposal: ${proposal}`);
    out(targetLine(tier, rs.measuredSec));
  } catch { /* advisory */ }
}
