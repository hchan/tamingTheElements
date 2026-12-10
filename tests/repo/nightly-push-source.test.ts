import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { diffLines, e2eLines, exemptShasFromRows, loadLedger, pcRows, readMode, type LedgerOk } from '../../tools/ci/nightly-push-source';
import { validateStatus } from '../../tools/ci/nightly-status';
import { appendRun, runsPath, type RunRow } from '../../tools/ci/run-ledger';
import type { PcRun } from '../../tools/ci/pc-run';

import { repoRoot as ROOT } from './helpers/repo-root';
import { fakeSha } from './helpers/fake-sha';
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/push-source-'));
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });
let n = 0;
const fresh = (): string => { const d = join(scratch, `d${String(n++)}`); mkdirSync(d, { recursive: true }); return d; };
const SHA = fakeSha('a');
const row = (over: Partial<RunRow> = {}): RunRow => ({ v: 1, runId: 'r1', event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', sha: SHA, startedAt: '2026-12-01T00:00:00.000Z', endedAt: '2026-12-01T01:00:00.000Z', verdict: 'ok', code: 0, ...over });
const ok = (d: string): LedgerOk => { const l = loadLedger(d); if (!l.ok) throw new Error(l.why); return l; };

describe('nightly-push-source', () => {
  it('env flag gives legacy, default is compare', () => {
    expect(readMode({ TTE_PUSH_READ_LEGACY: '1' })).toBe('legacy');
    expect(readMode({})).toBe('compare');
    expect(readMode({ TTE_PUSH_READ_LEGACY: '0' })).toBe('compare');
  });

  it('missing, empty and torn ledgers fall back without throwing', () => {
    const missing = fresh();
    expect(loadLedger(missing)).toEqual({ ok: false, why: 'runs.jsonl missing' });
    const empty = fresh();
    writeFileSync(runsPath(empty), '');
    expect(loadLedger(empty).ok).toBe(false);
    const torn = fresh();
    writeFileSync(runsPath(torn), '{"v":1,"runId":"x","ev');
    expect(loadLedger(torn).ok).toBe(false);
    expect(loadLedger(join(scratch, 'nope', 'deeper')).ok).toBe(false);
  });

  it('coverage start is the first row endedAt, else startedAt', () => {
    const d = fresh();
    appendRun(d, row(), 'darwin');
    expect(ok(d).coverageStart).toBe('2026-12-01T01:00:00.000Z');
    const e = fresh();
    appendRun(e, row({ event: 'start', endedAt: undefined }), 'darwin');
    expect(ok(e).coverageStart).toBe('2026-12-01T00:00:00.000Z');
  });

  it('projects valid statuses, takes tests from the matching legacy line, skips skip- runs', () => {
    const d = fresh();
    appendRun(d, row({ runId: 'r1', rawId: 'raw-1', verdict: 'red', code: 1, counts: { total: 5, passed: 4, failed: 1, flaky: 0, skipped: 0, knownRed: 0, unrecorded: 1 } }), 'darwin');
    appendRun(d, row({ runId: 'skip-2', startedAt: '2026-12-02T00:00:00.000Z', endedAt: '2026-12-02T00:00:01.000Z' }), 'darwin');
    appendRun(d, row({ runId: 'r3', event: 'start', endedAt: undefined, startedAt: '2026-12-03T00:00:00.000Z' }), 'darwin');
    const legacyLine = JSON.stringify({ schema: 1, state: 'red', sha: SHA, rawId: 'raw-1', startedAt: '2026-12-01T00:00:00.000Z', finishedAt: '2026-12-01T01:00:00.000Z', exit: 1, ranOn: 'pc', failed: [{ file: 'a.spec.ts', title: 't' }], flaky: [], unrecorded: [{ file: 'a.spec.ts', title: 't' }], reason: '1 failed' });
    const old = JSON.stringify({ schema: 1, state: 'pass', sha: SHA, rawId: 'raw-old', startedAt: '2026-11-01T00:00:00.000Z', finishedAt: '2026-11-01T01:00:00.000Z', exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '' });
    const out = e2eLines([old, legacyLine, 'garbage'], ok(d));
    expect(out.backfill.map((s) => s.rawId)).toEqual(['raw-old']);
    expect(out.projected.map((s) => s.rawId)).toEqual(['raw-1', 'r3']);
    for (const s of out.lines) expect(validateStatus(JSON.parse(JSON.stringify(s)))).toMatchObject({ sha: SHA });
    expect(out.projected[0]?.unrecorded).toEqual([{ file: 'a.spec.ts', title: 't' }]);
    expect(out.projected[1]?.state).toBe('pending');
  });

  it('an unmatched red gets unique placeholders so it counts as a new red', () => {
    const d = fresh();
    appendRun(d, row({ runId: 'r9', verdict: 'red', code: 1, counts: { total: 9, passed: 6, failed: 3, flaky: 0, skipped: 0, knownRed: 0, unrecorded: 3 } }), 'darwin');
    const s = e2eLines([], ok(d)).projected[0];
    expect(s?.unrecorded.map((u) => u.file)).toEqual(['<ledger:r9:0>', '<ledger:r9:1>', '<ledger:r9:2>']);
    expect(validateStatus(s)).toMatchObject({ sha: SHA });
    const d2 = fresh();
    appendRun(d2, row({ runId: 'r8', verdict: 'red', code: 1 }), 'darwin');
    expect(e2eLines([], ok(d2)).projected[0]?.unrecorded).toHaveLength(1);
  });

  it('pcRows carries redClass and resolvedBy, keeps Mac rows mac, backfills older legacy rows', () => {
    const d = fresh();
    appendRun(d, row({ runId: 'g1', kind: 'gate', lane: 'commit', verdict: 'red', redClass: 'flaky', sha: 'b'.repeat(40) }), 'darwin');
    appendRun(d, row({ runId: 'g2', kind: 'gate', lane: 'fast', machine: 'mac', verdict: 'red', sha: 'c'.repeat(40) }), 'darwin');
    appendRun(d, row({ event: 'note', runId: 'g2', kind: 'gate', lane: 'fast', machine: 'mac', note: { resolvedBy: 'fix1' } }), 'darwin');
    const legacy = [
      { runId: 'old', kind: 'gate', sha: 'd'.repeat(40), machine: 'pc', verdict: 'red', finishedAt: '2026-11-01T00:00:00.000Z' },
      { runId: 'g1', kind: 'gate', sha: 'b'.repeat(40), machine: 'pc', verdict: 'red', finishedAt: '2026-12-01T01:00:00.000Z' },
    ] as unknown as PcRun[];
    const out = pcRows(legacy, ok(d));
    expect(out.backfill.map((r) => r.runId)).toEqual(['old']);
    expect(out.projected.map((r) => [r.runId, r.kind, r.machine, r.redClass, r.resolvedBy])).toEqual([
      ['g1', 'gate', 'pc', 'flaky', undefined],
      ['g2', 'gate-fast', 'mac', undefined, 'fix1'],
    ]);
    expect([...exemptShasFromRows(out.rows)]).toEqual(['b'.repeat(40)]);
  });

  it('diffLines reports items in only one view', () => {
    expect(diffLines(['a', 'b'], ['b', 'c'])).toEqual({ onlyA: ['a'], onlyB: ['c'] });
  });

  it('a torn trailing line does not hide earlier rows', () => {
    const d = fresh();
    appendRun(d, row(), 'darwin');
    appendFileSync(runsPath(d), '{"v":1,"runId":"torn","ev');
    expect(loadLedger(d).ok).toBe(true);
  });
});
