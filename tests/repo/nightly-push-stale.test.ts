import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pushLastGreen, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';

describe('pushLastGreen stale wording', () => {
  const A = 'a'.repeat(40);
  const B = 'b'.repeat(40);
  const green = JSON.stringify(finishStatus(pendingStatus(A, 'raw-1', 's'), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC'));
  const newRed = JSON.stringify(finishStatus(pendingStatus(B, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'tests/e2e/a.spec.ts', title: 'x' }], flaky: [] }, [], 'f', 'PC'));
  const blocker = (tested: 'behind' | 'diverged'): string => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'nightly-stale-w-'));
    try {
      const d: PushDeps = { env: {}, repo: dir, statusDir: dir, now: () => new Date(2026, 10, 29, 2, 0, 0), out: () => undefined, run: (_c, args) => {
        const ok = (code = 0) => ({ code, stdout: '2\n', stderr: '' });
        if (args[0] === 'merge-base') {
          if (args[2] === 'origin/main') return ok(1);
          if (args[3] === 'origin/main') return ok(tested === 'behind' ? 0 : 1);
        }
        return ok();
      } };
      writeFileSync(join(dir, 'nightly-history.jsonl'), `${green}\n${newRed}\n`);
      pushLastGreen(d, B, Date.now());
      return (JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as { blockers: string[] }).blockers.join(' ');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  it('says already contained when the green run is an ancestor of origin/main, diverged otherwise', () => {
    expect(blocker('behind')).toMatch(/already contained in (it|origin\/main)/);
    expect(blocker('behind')).not.toMatch(/diverged/);
    expect(blocker('diverged')).toMatch(/diverged from origin\/main/);
  });
});
