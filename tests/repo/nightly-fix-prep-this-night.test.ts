import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fix } from '../../tools/ci/nightly-fix';
import { statusIsThisNights } from '../../tools/ci/nightly-fix-logic-schedule';
import { finishStatus, pendingStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { deps, dir, out, SHA, useHarness } from './nightly-fix-harness';

// Host-local clock like the clean-route test: run 23:00 to 00:28, job at 02:00. The fix-loop path (prepNight) must judge freshness with the same helper as the clean-push path.
const at = (day: number, h: number, m = 0): Date => new Date(2026, 11, day, h, m, 0, 0);
const JOB = at(8, 2);
const red = (startedAt: Date, finishedAt: Date): NightlyStatus =>
  finishStatus(pendingStatus(SHA, 'raw-1', startedAt.toISOString()), 1, { passed: 1, failed: [{ file: 'menu.spec.ts', title: 'opens' }], flaky: [] }, [], finishedAt.toISOString(), 'PC');
const write = (s: NightlyStatus): void => {
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(s));
};
// The harness temp dir lives under the checkout, so the output can echo the checkout path (e.g. a worktree named *stale*): match on the output without it.
const outside = (): string => out.split(process.cwd()).join('<repo>');
const prep = (): void => { fix(deps({ clock: JOB }), true, { notBefore: JOB.toISOString(), startMs: JOB.getTime() }); };

describe('nightly-fix prep: same this-night freshness as the clean-push path', () => {
  useHarness();
  it('a status finished 00:28 today is fresh in both paths', () => {
    const s = red(at(7, 23), at(8, 0, 28));
    expect(statusIsThisNights(s, JOB.getTime(), JOB)).toBe(true);
    write(s);
    prep();
    expect(outside()).not.toContain('stale');
    expect(out).toContain('dry run');
  });
  it("yesterday's status is stale in both paths", () => {
    const s = red(at(6, 23), at(7, 0, 28));
    expect(statusIsThisNights(s, JOB.getTime(), JOB)).toBe(false);
    write(s);
    prep();
    expect(out).toContain('stale or was not collected');
  });
});
