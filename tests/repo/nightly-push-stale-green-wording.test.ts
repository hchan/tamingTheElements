import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pushLastGreen, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

// 2026-12-08: tonight's run was green but finished before the 09:00 job started, so the clean route refused it and the second chance
// said "had new reds". The wording must follow the verdict of tonight's run.
describe('pushLastGreen stale wording follows tonight verdict', () => {
  const A = 'a'.repeat(40);
  const B = 'b'.repeat(40);
  const green = (sha: string): string => JSON.stringify(finishStatus(pendingStatus(sha, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'));
  const red = (sha: string): string => JSON.stringify(finishStatus(pendingStatus(sha, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'tests/e2e/a.spec.ts', title: 'x' }], flaky: [] }, [], 'f', 'PC'));
  const run = (tonight: string): { blockers: string[]; verdict: string } => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-stale-green-'));
    try {
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 11, 8, 9, 0, 0), out: () => undefined, run: (_c, args) => {
        if (args[0] === 'merge-base' && args[2] === 'origin/main') return { code: 1, stdout: '', stderr: '' };
        return { code: 0, stdout: '', stderr: '' };
      } };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green(A)}\n${tonight}\n`);
      pushLastGreen(d, B, Date.now());
      return JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as { blockers: string[]; verdict: string };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  it('a green tonight run is not described as having new reds', () => {
    const s = run(green(B));
    expect(s.verdict).toBe('green');
    expect(s.blockers.join(' ')).not.toContain('had new reds');
    expect(s.blockers.join(' ')).toContain('no new reds');
    expect(s.blockers.join(' ')).toContain('finished before this job started');
  });
  it('a new-red tonight run still says new reds', () => {
    expect(run(red(B)).blockers.join(' ')).toContain('had new reds');
  });
});
