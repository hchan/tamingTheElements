import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SUMMARY_FETCH, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { readNotices } from '../../tools/ci/red-notices';
import { LEDGER_FILE, readLedger } from '../../tools/ci/pc-run-ledger';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const NOON = new Date(2026, 10, 30, 12, 0);
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-rec-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const ledger = () => readLedger(join(dir, LEDGER_FILE));

function mk(sha: string, rc: number, summary: string[], fetchFails = false): Deps {
  const q: GateQueue = {
    ready: () => Promise.resolve(true),
    submit: () => Promise.resolve('raw'),
    poll: () => Promise.resolve(rc),
    fetch: (_id, dest) => {
      if (fetchFails) return Promise.reject(new Error('scp broke'));
      const f = join(dest, 'fetch', SUMMARY_FETCH);
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, JSON.stringify({ steps: [{ name: 'test', ok: false, failingFiles: summary }] }));
      return Promise.resolve();
    },
    cancel: () => Promise.resolve(),
  };
  return { env: {}, repo: dir, dir, now: () => NOON, mainSha: () => sha, prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id', out: () => undefined };
}
const seed = (sha: string, jobId: string): void => {
  writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha, state: 'pending', pendingSince: NOON.getTime() - 60_000, rawId: `raw-${jobId}`, jobId }));
};

describe('pc-gate writes a run record per outcome', () => {
  it('two reds on two shas give two ledger rows and two red notices', async () => {
    seed('a'.repeat(40), 'j1');
    await tick(mk('a'.repeat(40), 1, ['x.test.ts']));
    seed('b'.repeat(40), 'j2');
    await tick(mk('b'.repeat(40), 1, ['y.test.ts']));
    expect(ledger().map((r) => [r.runId, r.verdict, r.sha[0]])).toEqual([['j1', 'red', 'a'], ['j2', 'red', 'b']]);
    expect(readNotices(dir).map((n) => n.failed)).toEqual([['x.test.ts'], ['y.test.ts']]);
  });
  it('collecting the same job twice leaves one row', async () => {
    seed('a'.repeat(40), 'j1');
    await tick(mk('a'.repeat(40), 0, []));
    seed('a'.repeat(40), 'j1');
    await tick(mk('a'.repeat(40), 0, []));
    expect(ledger()).toHaveLength(1);
    expect(ledger()[0]?.verdict).toBe('ok');
  });
  it('a fetch failure row carries the reason', async () => {
    seed('a'.repeat(40), 'j1');
    await tick(mk('a'.repeat(40), 1, [], true));
    const r = ledger()[0];
    expect(r?.verdict).toBe('red');
    expect(r?.stage).toContain('scp broke');
  });
  it('a not-run submit (PC not ready) records a not-run row', async () => {
    const d = mk('c'.repeat(40), 0, []);
    await tick({ ...d, queue: { ...d.queue, ready: () => Promise.resolve(false) } });
    const r = ledger();
    expect(r).toHaveLength(1);
    expect(r[0]?.verdict).toBe('not-run');
  });
});
