import { mkdtempSync, existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CtlError } from '../../tools/gpu-queue/client';
import { acquireLease, releaseLease } from '../../tools/ci/lease';
import { failedFromSummary, historyFile, main, readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

type Fake = GateQueue & { submitted: string[]; cancelled: string[]; pollRc: number | undefined | 'throw'; ready_: boolean; submitErr?: Error; summary?: string };
function fakeQueue(): Fake {
  const f: Fake = {
    submitted: [], cancelled: [], pollRc: undefined, ready_: true,
    ready: () => Promise.resolve(f.ready_),
    submit: (id) => {
      if (f.submitErr) return Promise.reject(f.submitErr);
      f.submitted.push(id);
      return Promise.resolve(`raw-${id}`);
    },
    poll: () => (f.pollRc === 'throw' ? Promise.reject(new CtlError('PC unreachable (ssh failed)', 94)) : Promise.resolve(f.pollRc)),
    fetch: (_r, dest) => {
      if (f.summary !== undefined) {
        mkdirSync(join(dest, 'fetch/.git/tte-gate'), { recursive: true });
        writeFileSync(join(dest, 'fetch/.git/tte-gate/gate-summary.json'), f.summary);
      }
      return Promise.resolve();
    },
    cancel: (r) => {
      f.cancelled.push(r);
      return Promise.resolve();
    },
  };
  return f;
}
const NOON = new Date(2026, 10, 27, 12, 0);
function deps(q: Fake, o: Partial<Deps> & { lines?: string[] } = {}): Deps {
  const lines = o.lines ?? [];
  let n = 0;
  return {
    env: {}, repo: dir, dir, now: () => NOON, mainSha: () => 'aaa1111', prepare: () => undefined, queue: q,
    optIn: () => true, newId: () => `id${String(++n)}`, out: (s) => { lines.push(s); }, ...o,
  };
}

describe('pc-gate tick', () => {
  it('is a no-op without opt-in', async () => {
    const q = fakeQueue(); const lines: string[] = [];
    expect(await tick(deps(q, { optIn: () => false, lines }))).toBe(0);
    expect(q.submitted).toEqual([]);
    expect(lines.join('')).toContain('no-op');
    expect(existsSync(statusFile(dir))).toBe(false);
  });

  it('submits a new sha and records pending with the raw id', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    expect(q.submitted).toEqual(['id1']);
    const s = readStored(dir);
    expect(s).toMatchObject({ state: 'pending', sha: 'aaa1111', rawId: 'raw-id1' });
    expect(readFileSync(historyFile(dir), 'utf8').trim().split('\n')).toHaveLength(1);
  });

  it('does not submit a second job while one is pending', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    await tick(deps(q)); // poll -> still running
    expect(q.submitted).toHaveLength(1);
    expect(readStored(dir).state).toBe('pending');
  });

  it('rc 0 -> pass, lastGreenSha set, and the same sha is not resubmitted', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 0;
    await tick(deps(q));
    expect(readStored(dir)).toMatchObject({ state: 'pass', lastGreenSha: 'aaa1111', rawId: null });
    expect(q.submitted).toHaveLength(1);
  });

  it('rc 0 then a newer main sha submits in the same tick once the hourly gap has passed', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 0;
    await tick(deps(q, { mainSha: () => 'bbb2222', now: () => new Date(NOON.getTime() + 10 * 60_000) }));
    expect(q.submitted).toHaveLength(1); // under the 60 min gap: no new submit yet
    await tick(deps(q, { mainSha: () => 'bbb2222', now: () => new Date(NOON.getTime() + 61 * 60_000) }));
    expect(q.submitted).toHaveLength(2);
    expect(readStored(dir)).toMatchObject({ state: 'pending', sha: 'bbb2222', lastGreenSha: 'aaa1111' });
  });

  it('rc 1 -> red with the failing files from the fetched summary', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 1;
    q.summary = JSON.stringify({ steps: [{ name: 'lint', ok: true }, { name: 'test', ok: false, failingFiles: ['tests/a.test.ts'] }] });
    await tick(deps(q));
    expect(readStored(dir)).toMatchObject({ state: 'red', failed: ['tests/a.test.ts'], firstRedSha: 'aaa1111' });
  });

  it('rc 1 without a summary still records the red', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 1;
    await tick(deps(q));
    expect(readStored(dir)).toMatchObject({ state: 'red', failed: ['gate:commit'] });
  });

  it('94 on submit is not-run (never a verdict) and retried next tick', async () => {
    const q = fakeQueue();
    q.submitErr = new CtlError('PC unreachable (ssh failed)', 94);
    await tick(deps(q));
    expect(readStored(dir)).toMatchObject({ state: 'not-run', notRunStreak: 1, lastGreenSha: null });
    q.submitErr = undefined;
    await tick(deps(q));
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-id1' });
  });

  it('PC not ready is not-run without submitting', async () => {
    const q = fakeQueue();
    q.ready_ = false;
    await tick(deps(q));
    expect(q.submitted).toEqual([]);
  });

  it('an unreachable PC while collecting leaves the job pending', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 'throw';
    await tick(deps(q));
    expect(readStored(dir)).toMatchObject({ state: 'pending', rawId: 'raw-id1' });
  });

  it('a job lost on the PC (rc 93) is not-run', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 93;
    await tick(deps(q, { mainSha: () => 'aaa1111' }));
    expect(readStored(dir).notRunStreak).toBe(1);
  });

  it('cancels only its own stale still-queued pending job after 60 min, then retries', async () => {
    const q = fakeQueue();
    q.queued = () => Promise.resolve(true);
    await tick(deps(q));
    await tick(deps(q, { now: () => new Date(NOON.getTime() + 61 * 60_000) }));
    expect(q.cancelled).toEqual(['raw-id1']);
    expect(q.submitted).toHaveLength(2);
  });

  it('skips inside the nightly window, even with --force on main unchanged logic', async () => {
    const q = fakeQueue();
    await tick(deps(q, { now: () => new Date(2026, 10, 27, 23, 0) }));
    expect(q.submitted).toEqual([]);
  });

  it('skips while the nightly is pending', async () => {
    const q = fakeQueue();
    writeFileSync(join(dir, 'nightly-status.json'), JSON.stringify({ state: 'pending' }));
    await tick(deps(q));
    expect(q.submitted).toEqual([]);
  });

  it('--force resubmits a tested sha but never doubles a pending job', async () => {
    const q = fakeQueue();
    await tick(deps(q));
    q.pollRc = 0;
    await tick(deps(q));
    expect(q.submitted).toHaveLength(1);
    q.pollRc = undefined;
    await main(['submit', '--force'], deps(q));
    expect(q.submitted).toHaveLength(2);
    await main(['submit', '--force'], deps(q));
    expect(q.submitted).toHaveLength(2);
  });

  it('a held tick lock skips the tick', async () => {
    const q = fakeQueue(); const lines: string[] = [];
    const h = acquireLease(join(dir, 'locks'), 'pc-gate-tick', { ttlHard: 60_000, heartbeatMs: 20_000 });
    await tick(deps(q, { lines }));
    expect(q.submitted).toEqual([]);
    expect(lines.join('')).toContain('lock');
    if (h) releaseLease(h.lease);
  });

  it('a tick takes over a dead-pid tick lease, logs it, and releases its own', async () => {
    const q = fakeQueue(); const lines: string[] = [];
    acquireLease(join(dir, 'locks'), 'pc-gate-tick', { ttlHard: 60_000, heartbeatMs: 20_000, pid: 2 ** 22 + 99 });
    await tick(deps(q, { lines }));
    expect(lines.join('')).toContain('reclaimed');
    expect(existsSync(join(dir, 'locks', 'pc-gate-tick.lease'))).toBe(false);
  });

  it('status prints and exits 0; unknown command exits 2', async () => {
    const lines: string[] = [];
    expect(await main(['status'], deps(fakeQueue(), { lines }))).toBe(0);
    expect(lines.join('')).toContain('never run');
    expect(await main(['nope'], deps(fakeQueue()))).toBe(2);
  });
});

describe('failedFromSummary', () => {
  it('lists failing files, falling back to the step name', () => {
    expect(failedFromSummary(JSON.stringify({ steps: [{ name: 'lint', ok: false }, { name: 'test', ok: false, failingFiles: ['a', 'b'] }, { name: 'build', ok: true }] }))).toEqual(['lint', 'a', 'b']);
    expect(failedFromSummary('not json')).toEqual([]);
  });
});

describe('pc-gate empty log (job raw-...-unit-f515b2)', () => {
  const headerOnly = (q: Fake, log: string): void => {
    const inner = q.fetch.bind(q);
    q.fetch = (r, dest) => {
      mkdirSync(dest, { recursive: true });
      writeFileSync(join(dest, 'output.log'), log);
      return inner(r, dest);
    };
  };
  it('red with a header-only log: status prints the no-test-lines message and the log tail', async () => {
    const q = fakeQueue(); headerOnly(q, 'PC gate job\nqueued behind unknown\n');
    await tick(deps(q));
    q.pollRc = 1;
    await tick(deps(q));
    const lines: string[] = [];
    await main(['status'], deps(q, { lines }));
    const text = lines.join('');
    expect(text).toContain('log has no test lines');
    expect(text).toContain('| queued behind unknown');
    expect(text).toContain('full log: pnpm gpu:log raw-id1');
  });
  it('fetch throws after a partial extract: the log tail is still shown; with no log, the empty-log fallback', async () => {
    for (const log of ['start\npartial tail line\n', null]) {
      const q = fakeQueue();
      q.fetch = (_r, dest) => {
        if (log !== null) { mkdirSync(dest, { recursive: true }); writeFileSync(join(dest, 'output.log'), log); }
        return Promise.reject(new Error('tar: unexpected EOF'));
      };
      await tick(deps(q));
      q.pollRc = 137;
      await tick(deps(q));
      const lines: string[] = [];
      await main(['status'], deps(q, { lines }));
      const text = lines.join('');
      expect(text).toContain(log === null ? '(empty log)' : '| partial tail line');
      expect(text).toContain('full log: pnpm gpu:log raw-id1');
      rmSync(join(dir, 'pc-gate'), { recursive: true, force: true });
      rmSync(statusFile(dir), { force: true });
    }
  });
  it('a run killed by the hard timeout (rc 124) with an in-progress summary records died before summary', async () => {
    const q = fakeQueue(); headerOnly(q, 'start\n');
    q.summary = JSON.stringify({ complete: false, running: ['test'], freeRamMb: 700, freeDiskGb: 12, steps: [{ name: 'lint', ok: true, exit: 0, sec: 4 }] });
    await tick(deps(q));
    q.pollRc = 124;
    await tick(deps(q));
    const lines: string[] = [];
    await main(['status'], deps(q, { lines }));
    const text = lines.join('');
    expect(text).toContain('died before summary (running: test)');
    expect(text).toContain('timeout (hard limit), free RAM 700 MB, free disk 12 GB');
    expect(text).toContain('stages: lint ok 4 s');
  });
});

describe('pc-gate tick supersede (end to end)', () => {
  const stale = (sha: string, rawId: string, ageMin: number): void => {
    writeFileSync(statusFile(dir), JSON.stringify({ sha, state: 'pending', pendingSince: NOON.getTime() - ageMin * 60_000, rawId, jobId: 'oldid', lastGreenSha: 'g', failed: [], freeze: { on: false, reason: '' } }));
  };
  it('a queued job on an old sha is cancelled, then main is submitted in the same tick', async () => {
    const q = fakeQueue();
    q.queued = () => Promise.resolve(true);
    stale('old1111', 'raw-old', 40);
    await tick(deps(q));
    expect(q.cancelled).toEqual(['raw-old']);
    expect(q.submitted).toHaveLength(1);
    expect(readStored(dir)).toMatchObject({ state: 'pending', sha: 'aaa1111' });
  });
  it('a 40 min job already executing on an old sha is left to finish, never cancelled', async () => {
    const q = fakeQueue();
    q.queued = () => Promise.resolve(false);
    stale('old1111', 'raw-old', 40);
    await tick(deps(q));
    expect(q.cancelled).toEqual([]);
    expect(q.submitted).toEqual([]);
    expect(readStored(dir)).toMatchObject({ state: 'pending', sha: 'old1111' });
  });
  it('a finished 40 min job on an old sha is collected (verdict kept), then main is submitted', async () => {
    const q = fakeQueue();
    q.pollRc = 0;
    stale('old1111', 'raw-old', 40);
    await tick(deps(q));
    expect(q.cancelled).toEqual([]);
    expect(readStored(dir).lastGreenSha).toBe('old1111');
    expect(q.submitted).toHaveLength(1);
  });
});
