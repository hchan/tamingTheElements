import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { statusFile, tick, type Deps } from '../../tools/ci/pc-gate';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { LEDGER_FILE, readLedger, upsert } from '../../tools/ci/pc-run-ledger';
import type { PcRun } from '../../tools/ci/pc-run';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const NOON = new Date(2026, 10, 30, 12, 0);
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-rgp-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const sha = (c: string): string => c.repeat(40);
const mk = (main: string, rc: number, prios: string[]): Deps => ({
  isAncestor: (a, b) => a === b || (a === sha('a') && b === sha('b')),
  env: {}, repo: dir, dir, now: () => NOON, mainSha: () => main, prepare: () => undefined, optIn: () => true, newId: () => 'new', out: () => undefined,
  queue: {
    ready: () => Promise.resolve(true),
    submit: (_id, _dir, p) => { prios.push(p ?? 'normal'); return Promise.resolve('raw'); },
    poll: () => Promise.resolve(rc),
    fetch: () => Promise.resolve(),
    cancel: () => Promise.resolve(),
  },
});
const redRow = (runId: string, s: string): PcRun => ({ runId, kind: 'gate', sha: s, lastGreenSha: null, suspect: { from: null, to: s, count: 1 }, machine: 'pc', verdict: 'red', code: 1, failing: [], logPath: null, stage: null, next: 'fix', finishedAt: NOON.toISOString() });

describe('pc-gate re-gate priority and resolvedBy', () => {
  it('a re-gate after a second red (sha differs from firstRedSha) is submitted high', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: sha('b'), state: 'red', firstRedSha: sha('a'), redSince: NOON.getTime() - 3_600_000, lastSubmitAt: NOON.getTime() - 10 * 60_000, freeze: { on: true, reason: 'red on main' } }));
    const prios: string[] = [];
    await tick(mk(sha('c'), 0, prios));
    expect(prios).toEqual(['top']);
  });
  it('a green clears the open red record with resolvedBy', async () => {
    upsert(join(dir, LEDGER_FILE), redRow('r1', sha('a')));
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: sha('b'), state: 'pending', pendingSince: NOON.getTime() - 60_000, rawId: 'raw-g', jobId: 'g1', firstRedSha: sha('a'), redSince: NOON.getTime() - 3_600_000 }));
    await tick(mk(sha('b'), 0, []));
    const rows = readLedger(join(dir, LEDGER_FILE));
    expect(rows.find((r) => r.runId === 'r1')?.resolvedBy).toBe('g1');
    expect(rows.find((r) => r.runId === 'g1')?.resolvedBy).toBeUndefined();
  });
});
