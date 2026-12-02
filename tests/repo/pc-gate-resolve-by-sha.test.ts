import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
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
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-rbs-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const sha = (c: string): string => c.repeat(40);
const deps = (main: string, anc: (a: string, b: string) => boolean): Deps => ({
  env: {}, repo: dir, dir, now: () => NOON, mainSha: () => main, prepare: () => undefined, optIn: () => true, newId: () => 'new', out: () => undefined,
  isAncestor: anc,
  queue: { ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(0), fetch: () => Promise.resolve(), cancel: () => Promise.resolve() },
});
const redRow = (runId: string, s: string): PcRun => ({ runId, kind: 'gate', sha: s, lastGreenSha: null, suspect: { from: null, to: s, count: 1 }, machine: 'pc', verdict: 'red', code: 1, failing: [], logPath: null, stage: null, next: 'fix', finishedAt: NOON.toISOString() });
const pendingGreen = (s: string): void => {
  writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: s, state: 'pending', pendingSince: NOON.getTime() - 60_000, rawId: 'raw-g', jobId: 'g1' }));
};
const resolved = (id: string): string | undefined => readLedger(join(dir, LEDGER_FILE)).find((r) => r.runId === id)?.resolvedBy;

describe('pc-gate resolveReds by sha', () => {
  it('a green at an unrelated sha leaves the red open', async () => {
    upsert(join(dir, LEDGER_FILE), redRow('r1', sha('a')));
    pendingGreen(sha('c'));
    await tick(deps(sha('c'), () => false));
    expect(resolved('r1')).toBeUndefined();
  });
  it('a green at a descendant sha resolves the red', async () => {
    upsert(join(dir, LEDGER_FILE), redRow('r1', sha('a')));
    pendingGreen(sha('b'));
    await tick(deps(sha('b'), (a, b) => a === sha('a') && b === sha('b')));
    expect(resolved('r1')).toBe('g1');
  });
  it('a green at the same sha resolves the red', async () => {
    upsert(join(dir, LEDGER_FILE), redRow('r1', sha('a')));
    pendingGreen(sha('a'));
    await tick(deps(sha('a'), () => false));
    expect(resolved('r1')).toBe('g1');
  });
});
