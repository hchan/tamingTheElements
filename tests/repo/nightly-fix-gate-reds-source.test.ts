import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { takeGateReds } from '../../tools/ci/nightly-fix-gate-reds';
import { appendRun, type RunRow } from '../../tools/ci/run-ledger';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const gate = (runId: string, machine: 'pc' | 'mac', verdict: string): RunRow[] => [
  { v: 1, runId, kind: 'gate', lane: 'commit', event: 'start', machine, sha: SHA, startedAt: '2026-12-01T10:00:00.000Z' },
  { v: 1, runId, kind: 'gate', lane: 'commit', event: 'end', machine, sha: SHA, startedAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:05:00.000Z', verdict, code: 1, failing: ['x.spec.ts:3'] },
];

describe('takeGateReds ledger union', () => {
  let dir: string;
  beforeEach(() => { mkdirSync('.scratch', { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'reds-src-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const put = (rows: RunRow[]): void => { for (const r of rows) appendRun(dir, r, 'darwin'); };

  it('takes a ledger-only PC red with an unknown suspect range', () => {
    put(gate('pcred1', 'pc', 'red'));
    const got = takeGateReds(dir, 'now', {});
    expect(got.map((i) => i.runId)).toEqual(['pcred1']);
    expect(got[0]?.suspect).toEqual({ from: null, to: SHA, count: 0 });
    expect(got[0]?.failing).toEqual(['x.spec.ts:3']);
  });
  it('never takes a Mac red', () => {
    put(gate('macred1', 'mac', 'red'));
    expect(takeGateReds(dir, 'now', {})).toEqual([]);
  });
  it('TTE_PUSH_READ_LEGACY=1 ignores the ledger', () => {
    put(gate('pcred2', 'pc', 'red'));
    expect(takeGateReds(dir, 'now', { TTE_PUSH_READ_LEGACY: '1' })).toEqual([]);
  });
  it('legacy red is taken once and not duplicated by the ledger copy', () => {
    put(gate('both', 'pc', 'red'));
    writeFileSync(join(dir, 'pc-runs.jsonl'), `${JSON.stringify({ runId: 'both', kind: 'gate', sha: SHA, lastGreenSha: null, suspect: { from: 'b', to: SHA, count: 2 }, machine: 'pc', verdict: 'red', code: 1, failing: [], logPath: null, stage: null, next: 'fix', finishedAt: '2026-12-01T10:05:00.000Z' })}\n`);
    const got = takeGateReds(dir, 'now', {});
    expect(got).toHaveLength(1);
    expect(got[0]?.suspect.count).toBe(2);
    expect(takeGateReds(dir, 'later', {})).toEqual([]);
  });
});
