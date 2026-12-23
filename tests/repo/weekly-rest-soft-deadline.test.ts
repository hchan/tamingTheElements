import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANES, renderJob, type JobSpec } from '../../tools/ci/pc-job';
import { restAlarmLine } from '../../tools/ci/nightly-rest';
import { finishStatus, parseResults, pendingStatus } from '../../tools/ci/nightly-status';
import { FULL_LANE_HARD_SEC, SOFT_DEADLINE_MARGIN_SEC, hitSoftDeadline, softDeadlineSec } from '../../tools/ci/soft-deadline';

// idea weekly-rest-tier-exceeds-7h-cap-1223: the 2026-12-20 rest run hit the 7 h cap (exit 124), wrote no report and counted as not-run.
const SHA = 'a'.repeat(40);
const spec = (lane: 'full' | 'short'): JobSpec => ({
  id: '20261223-100000-full-soft',
  lane,
  source: { sha: SHA, ref: 'refs/tte-remote/x', sha256: 'b'.repeat(64), bundle: 'src.bundle' },
  command: ['corepack', 'pnpm', 'e2e'],
  env: {},
  fetch: [],
  preflight: false,
});
const pending = pendingStatus(SHA, 'raw-1', '2026-12-20T17:00:00Z', undefined, 'rest');
const FINISH = '2026-12-21T00:00:00Z';
const json = (durationMs: number): unknown => ({
  stats: { duration: durationMs },
  suites: [{ file: 'a.spec.ts', specs: [{ title: 't', file: 'a.spec.ts', tests: [{ status: 'expected' }] }] }],
});
const done = (r: unknown, exit: number) => finishStatus(pending, exit, parseResults(r), [], FINISH, 'pc');
const SOFT_MS = (FULL_LANE_HARD_SEC - SOFT_DEADLINE_MARGIN_SEC) * 1000;

describe('soft deadline below the PC wall-clock cap', () => {
  it('the soft deadline is under the full lane cap, and only the full lane has one', () => {
    expect(softDeadlineSec('full', LANES.full.hardSec)).toBe(FULL_LANE_HARD_SEC - SOFT_DEADLINE_MARGIN_SEC);
    expect(LANES.full.hardSec).toBe(FULL_LANE_HARD_SEC);
    expect(softDeadlineSec('short', LANES.short.hardSec)).toBeUndefined();
  });
  it('the full-lane job exports TTE_E2E_GLOBAL_TIMEOUT_SEC below hardSec; the short lane does not', () => {
    expect(renderJob(spec('full')).jobSh).toContain(`export TTE_E2E_GLOBAL_TIMEOUT_SEC=${String(FULL_LANE_HARD_SEC - SOFT_DEADLINE_MARGIN_SEC)}`);
    expect(renderJob(spec('short')).jobSh).not.toContain('TTE_E2E_GLOBAL_TIMEOUT_SEC');
  });
  it('playwright.config.ts reads it as globalTimeout', () => {
    expect(readFileSync('playwright.config.ts', 'utf8')).toMatch(/globalTimeout: Number\(process\.env\['TTE_E2E_GLOBAL_TIMEOUT_SEC'\]/);
  });
  it('hitSoftDeadline: a run at the deadline or with interrupted tests, not a normal one', () => {
    expect(hitSoftDeadline(SOFT_MS)).toBe(true);
    expect(hitSoftDeadline(60_000, 3)).toBe(true);
    expect(hitSoftDeadline(3 * 3600 * 1000)).toBe(false);
  });
});

describe('a run stopped at the soft deadline is recorded partial, not not-run', () => {
  it('a report written at the deadline is red with partial: true and counts', () => {
    const st = done(json(SOFT_MS), 1);
    expect(st.state).toBe('red');
    expect(st).toMatchObject({ partial: true, counts: { passed: 1 } });
    expect(st.reason).toMatch(/^partial:/);
  });
  it('a normal finish is not partial', () => {
    const st = done(json(3600_000), 0);
    expect(st.state).toBe('pass');
    expect(st.partial).toBeUndefined();
  });
  it('a partial run always alarms for the Monitor, even without unrecorded reds', () => {
    const at = new Date('2026-12-21T00:00:00Z');
    expect(restAlarmLine(at, done(json(SOFT_MS), 1))).toMatch(/RED stage=rest partial: partial:/);
    expect(restAlarmLine(at, done(json(3600_000), 0))).toBeUndefined();
  });
});
