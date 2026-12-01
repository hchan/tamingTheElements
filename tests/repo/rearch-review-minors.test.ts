import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { reasonLines } from '../../tools/ci/nightly-push-dry';
import type { PushStatus } from '../../tools/ci/nightly-push';
import { pushLeaseDirFor, pushToMain, type PusherDeps } from '../../tools/ci/pusher';

const SHA = 'a'.repeat(40);
const ok = { code: 0, stdout: '', stderr: '' };
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'rearch-minors-'));
};

describe('rearch integration review minors', () => {
  it('redacts addresses from a failed git push reason', async () => {
    const d: PusherDeps = {
      env: {}, repo: '.', leaseDir: scratch(), now: () => 1, sleep: () => Promise.resolve(), hardStopMs: 1, pidAlive: () => true,
      run: (_c, args) => {
        if (args[0] === 'merge-base') return args[3] === 'origin/main' ? { ...ok, code: 1 } : ok;
        if (args[0] === 'push') return { code: 1, stdout: '', stderr: 'fatal: unable to access user@10.1.2.3:repo.git' };
        return ok;
      },
    };
    const o = await pushToMain(d, SHA, 'x');
    expect(o.kind).toBe('push-failed');
    expect(o.reason).not.toContain('10.1.2.3');
  });
  it('the lease dir falls back to <git dir>/tte-locks, never a relative path', () => {
    expect(pushLeaseDirFor('/c/.git\n', '/r/.git')).toBe(join('/c/.git', 'tte-locks'));
    expect(pushLeaseDirFor('', '/r/.git')).toBe(join('/r/.git', 'tte-locks'));
  });
  it('dry-run reasonLines gives a reason when there are no blockers (already-on-origin)', () => {
    const s = { schema: 1, verdict: 'pass', sha: SHA, pushed: false, blockers: [], reason: 'already on origin' } as unknown as PushStatus;
    expect(reasonLines(s, [])).toContain('  reason: already on origin');
  });
});
