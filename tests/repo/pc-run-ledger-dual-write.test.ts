import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PcRun } from '../../tools/ci/pc-run';
import { LEDGER_FILE, ack, readLedger, upsert } from '../../tools/ci/pc-run-ledger';
import { readRuns } from '../../tools/ci/run-ledger';
import { statusFile, tick, type Deps } from '../../tools/ci/pc-gate';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';

const hoisted = vi.hoisted(() => ({ throwAppend: false }));
vi.mock('../../tools/ci/run-ledger', async (orig) => {
  const m = await orig<typeof import('../../tools/ci/run-ledger')>();
  return { ...m, appendRun: (...a: Parameters<typeof m.appendRun>) => { if (hoisted.throwAppend) throw new Error('boom'); m.appendRun(a[0], a[1], 'darwin'); } };
});

const SCRATCH = '.scratch/run-ledger-gate-dual-write';
const NOON = new Date(2026, 10, 30, 12, 0);
let dir: string;
beforeEach(() => { hoisted.throwAppend = false; mkdirSync(SCRATCH, { recursive: true }); dir = mkdtempSync(`${SCRATCH}/t-`); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const sha = (c: string): string => c.repeat(40);
const run = (runId: string, s: string, verdict: PcRun['verdict'] = 'red'): PcRun => ({ runId, kind: 'gate', sha: s, lastGreenSha: null, suspect: { from: null, to: s, count: 1 }, machine: 'pc', verdict, code: 1, failing: ['a.spec.ts:1'], logPath: 'pc-gate/x/out/output.log', stage: 'e2e', next: 'fix', finishedAt: NOON.toISOString() });
const file = (): string => join(dir, LEDGER_FILE);
const deps = (anc: (a: string, b: string) => boolean): Deps => ({
  env: {}, repo: dir, dir, now: () => NOON, mainSha: () => sha('b'), prepare: () => undefined, optIn: () => true, newId: () => 'new', out: () => undefined, isAncestor: anc,
  queue: { ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(0), fetch: () => Promise.resolve(), cancel: () => Promise.resolve() },
});

describe('pc-run-ledger dual-write to runs.jsonl', () => {
  it('every upsert appends an end row with the PcRun fields', () => {
    upsert(file(), run('r1', sha('a')));
    const rows = readRuns(dir);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ v: 1, runId: 'r1', event: 'end', kind: 'gate', lane: 'commit', machine: 'pc', sha: sha('a'), verdict: 'red', code: 1, failing: ['a.spec.ts:1'], reason: 'e2e', logRef: 'pc-gate/x/out/output.log' });
  });
  it('ack appends a note row', () => {
    upsert(file(), run('r1', sha('a')));
    ack(file(), ['r1'], 'T');
    expect(readRuns(dir).at(-1)).toMatchObject({ runId: 'r1', event: 'note', note: { ack: 'T' } });
  });
  it('a throwing appendRun leaves pc-runs.jsonl identical and does not throw', () => {
    upsert(file(), run('r0', sha('a')));
    upsert(file(), run('r1', sha('b')));
    const ref = readFileSync(file(), 'utf8');
    const dir2 = mkdtempSync(`${SCRATCH}/t-`);
    try {
      hoisted.throwAppend = true;
      upsert(join(dir2, LEDGER_FILE), run('r0', sha('a')));
      upsert(join(dir2, LEDGER_FILE), run('r1', sha('b')));
      expect(readFileSync(join(dir2, LEDGER_FILE), 'utf8')).toBe(ref);
    } finally { rmSync(dir2, { recursive: true, force: true }); }
  });
  it('resolveReds holds the ledger lease across its read-modify-write and appends a note per resolved red', async () => {
    upsert(file(), run('r1', sha('a')));
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: sha('b'), state: 'pending', pendingSince: NOON.getTime() - 60_000, rawId: 'raw-g', jobId: 'g1' }));
    // isAncestor runs between resolveReds' read and write: a concurrent upsert must be refused (lease held), not silently overwritten.
    let blocked = false;
    await tick(deps((a, b) => {
      try { upsert(file(), run('late', sha('c')), 60); } catch { blocked = true; }
      return a === sha('a') && b === sha('b');
    }));
    expect(blocked).toBe(true);
    expect(readLedger(file()).find((r) => r.runId === 'r1')?.resolvedBy).toBe('g1');
    expect(readRuns(dir).filter((r) => r.event === 'note' && r.note?.resolvedBy === 'g1').map((r) => r.runId)).toEqual(['r1']);
  });
});
