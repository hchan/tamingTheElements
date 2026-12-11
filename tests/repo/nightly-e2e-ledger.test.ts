import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { e2eEnd, e2eNotRun, e2eRunId, e2eStart, precheckRow, precheckRunId } from '../../tools/ci/nightly-e2e-ledger';
import { foldRuns, readRuns } from '../../tools/ci/run-ledger';
import type { NightlyStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('d');
const T0 = '2026-11-20T02:00:00Z';
const T1 = '2026-11-20T03:30:00Z';
const scratch = resolve(__dirname, '../../.scratch/nightly-e2e-ledger-direct-test');
let dir: string;

const realPlatform = process.env['TTE_PLATFORM'];
/** The ledger writer is Mac-only (appendRun refuses off darwin); pin TTE_PLATFORM (which wins over process.platform) so the tests are hermetic on the Linux PC and under an exported TTE_PLATFORM. */
const pinDarwin = (): void => { process.env['TTE_PLATFORM'] = 'darwin'; };
const restorePlatform = (): void => { if (realPlatform === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = realPlatform; };

beforeEach(() => {
  pinDarwin();
  mkdirSync(scratch, { recursive: true });
  dir = mkdtempSync(join(scratch, 'ledger-'));
});
afterEach(() => {
  restorePlatform();
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const status = (over: Partial<NightlyStatus> = {}): NightlyStatus => ({
  schema: 1, state: 'pass', sha: SHA, rawId: 'raw-9', startedAt: T0, finishedAt: T1, exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '', ...over,
});
const counts = { total: 10, passed: 7, failed: 2, flaky: 1, skipped: 0, knownRed: 1 };

describe('run ids', () => {
  it('uses the raw id when present, else a synthetic one from the start time', () => {
    expect(e2eRunId('raw-1', T0)).toBe('raw-1');
    expect(e2eRunId('', T0)).toBe(`e2e-${T0}`);
    expect(precheckRunId(T0)).toBe(`precheck-${T0}`);
  });
});

describe('e2eStart', () => {
  it('writes one start row with the full-lane pc shape', () => {
    e2eStart(dir, SHA, 'raw-1', T0);
    expect(readRuns(dir)).toEqual([{ v: 1, runId: 'raw-1', event: 'start', kind: 'e2e', lane: 'full', machine: 'pc', sha: SHA, startedAt: T0, rawId: 'raw-1' }]);
  });
  it('falls back to the synthetic run id when the PC gave no id', () => {
    e2eStart(dir, SHA, '', T0);
    expect(readRuns(dir)[0]?.runId).toBe(`e2e-${T0}`);
  });
});

describe('e2eEnd', () => {
  it('writes nothing for a pending status', () => {
    e2eEnd(dir, status({ state: 'pending' }));
    expect(readRuns(dir)).toEqual([]);
  });
  it('maps a pass to verdict ok with counts and code', () => {
    e2eEnd(dir, status({ counts }));
    const [r] = readRuns(dir);
    expect(r).toMatchObject({ runId: 'raw-9', event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', verdict: 'ok', code: 0, endedAt: T1, startedAt: T0, ranOn: 'pc', rawId: 'raw-9', logRef: 'nightly-results.json' });
    expect(r?.counts).toEqual({ ...counts, unrecorded: 0 });
    expect(r).not.toHaveProperty('failing');
    expect(r).not.toHaveProperty('redClass');
  });
  it('maps a red to verdict red, failing refs (file:line) capped at 10 and redClass', () => {
    const failed = Array.from({ length: 12 }, (_, i) => ({ file: `tests/e2e/f${String(i)}.spec.ts`, ...(i === 0 ? { line: 7 } : {}), title: 't' }));
    e2eEnd(dir, status({ state: 'red', exit: 1, failed: failed as unknown as NightlyStatus['failed'], counts }));
    const [r] = readRuns(dir);
    expect(r?.verdict).toBe('red');
    expect(r?.code).toBe(1);
    expect(r?.redClass).toBe('known-red');
    expect(r?.failing).toHaveLength(10);
    expect(r?.failing?.[0]).toBe('tests/e2e/f0.spec.ts:7');
    expect(r?.failing?.[1]).toBe('tests/e2e/f1.spec.ts');
  });
  it('marks a red with unrecorded failures as redClass unrecorded and counts them', () => {
    const u = [{ file: 'a.spec.ts', title: 't' }] as unknown as NightlyStatus['unrecorded'];
    e2eEnd(dir, status({ state: 'red', exit: 1, unrecorded: u, failed: u, counts }));
    const [r] = readRuns(dir);
    expect(r?.redClass).toBe('unrecorded');
    expect(r?.counts?.unrecorded).toBe(1);
  });
  it('maps any other state to not-run, omits a null exit and empty rawId, keeps the reason', () => {
    e2eEnd(dir, status({ state: 'not-run' as NightlyStatus['state'], exit: null, rawId: '', reason: 'submit blocked', ranOn: '' }));
    const [r] = readRuns(dir);
    expect(r).toMatchObject({ runId: `e2e-${T0}`, verdict: 'not-run', reason: 'submit blocked' });
    for (const k of ['code', 'rawId', 'ranOn', 'counts', 'redClass']) expect(r).not.toHaveProperty(k);
  });
  it('folds with a start row into one run', () => {
    e2eStart(dir, SHA, 'raw-9', T0);
    e2eEnd(dir, status());
    const runs = foldRuns(readRuns(dir));
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ runId: 'raw-9', verdict: 'ok', events: ['start', 'end'] });
  });
});

describe('e2eNotRun', () => {
  it('writes an end row with verdict not-run, the reason and the exit code', () => {
    e2eNotRun(dir, SHA, T0, T1, 94, 'PC busy');
    expect(readRuns(dir)).toEqual([{ v: 1, runId: `e2e-${T0}`, event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', sha: SHA, startedAt: T0, endedAt: T1, verdict: 'not-run', code: 94, reason: 'PC busy' }]);
  });
  it('omits code for a null exit', () => {
    e2eNotRun(dir, SHA, T0, T1, null, 'x');
    expect(readRuns(dir)[0]).not.toHaveProperty('code');
  });
});

describe('precheckRow', () => {
  it('writes a start row on the commit lane on the mac with no verdict', () => {
    precheckRow(dir, 'start', SHA, T0);
    expect(readRuns(dir)[0]).toEqual({ v: 1, runId: `precheck-${T0}`, event: 'start', kind: 'precheck', lane: 'commit', machine: 'mac', sha: SHA, startedAt: T0 });
  });
  it('writes an end row: pass is ok, fail is red with code and reason', () => {
    precheckRow(dir, 'end', SHA, T0, { endedAt: T1, pass: true });
    precheckRow(dir, 'end', SHA, T0, { endedAt: T1, pass: false, code: 3, reason: 'lint' });
    const [a, b] = readRuns(dir);
    expect(a).toMatchObject({ event: 'end', verdict: 'ok', endedAt: T1, logRef: 'nightly-precheck.json' });
    expect(a).not.toHaveProperty('code');
    expect(b).toMatchObject({ verdict: 'red', code: 3, reason: 'lint' });
  });
});

describe('write failure', () => {
  it('never throws and reports one stderr line per failed append', () => {
    const blocker = join(dir, 'not-a-dir');
    writeFileSync(blocker, 'x');
    const bad = join(blocker, 'sub');
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    expect(() => {
      e2eStart(bad, SHA, 'raw-1', T0);
      e2eEnd(bad, status());
      e2eNotRun(bad, SHA, T0, T1, 1, 'r');
      precheckRow(bad, 'start', SHA, T0);
    }).not.toThrow();
    const lines = err.mock.calls.map((c) => String(c[0]));
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('run-ledger: append failed (e2e raw-1)');
    expect(lines[3]).toContain(`(precheck precheck-${T0})`);
  });
});
