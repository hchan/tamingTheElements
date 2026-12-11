import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/ci/run-ledger-verify';

import { repoRoot as ROOT } from './helpers/repo-root';
import { fakeSha } from './helpers/fake-sha';
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/run-ledger-verify-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});
let n = 0;
const SHA = fakeSha('a');
const lines = (rows: object[]): string => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');

/** A dir with a gate run g1 (ok), an e2e night n1 (red) in the ledger; the old files match unless `oldVerdict` differs. */
function fixture(oldVerdict = 'ok'): string {
  const d = join(scratch, `d${String(n++)}`);
  mkdirSync(d, { recursive: true });
  const base = { v: 1, sha: SHA, startedAt: '2026-12-01T01:00:00.000Z' };
  writeFileSync(join(d, 'runs.jsonl'), lines([
    { ...base, runId: 'g1', event: 'start', kind: 'gate', lane: 'commit', machine: 'pc' },
    { ...base, runId: 'g1', event: 'end', kind: 'gate', lane: 'commit', machine: 'pc', endedAt: '2026-12-01T01:05:00.000Z', verdict: 'ok', reason: 'all green' },
    { ...base, runId: 'n1', rawId: 'n1', event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', endedAt: '2026-12-01T02:00:00.000Z', verdict: 'red' },
  ]));
  writeFileSync(join(d, 'pc-runs.jsonl'), lines([
    { runId: 'old', sha: SHA, verdict: 'red', finishedAt: '2026-11-01T00:00:00.000Z' },
    { runId: 'g1', sha: SHA, verdict: oldVerdict, finishedAt: '2026-12-01T01:05:00.000Z' },
  ]));
  writeFileSync(join(d, 'nightly-history.jsonl'), lines([{ rawId: 'n1', sha: SHA, state: 'red', startedAt: '2026-12-01T01:00:00.000Z' }]));
  return d;
}
const run = (cmd: string, argv: string[], dir: string): { code: number; out: string[] } => {
  const out: string[] = [];
  return { code: main(cmd, argv, dir, (s) => out.push(s)), out };
};

describe('runs:verify and runs:tail', () => {
  it('exits 0 on a clean fixture (old pre-ledger rows are not mismatches)', () => {
    expect(run('verify', [], fixture()).code).toBe(0);
  });
  it('exits 1 and names the run when an old verdict is flipped', () => {
    const r = run('verify', [], fixture('red'));
    expect(r.code).toBe(1);
    expect(r.out.join('\n')).toContain('g1');
  });
  describe('old status files', () => {
    const OTHER = 'b'.repeat(40);
    const T = '2026-12-01T03:00:00.000Z';
    /** fixture() plus push and fix ledger rows and (optionally) matching old files. */
    function withStatus(pushSha = SHA, fix = true): string {
      const d = fixture();
      const row = (kind: string, runId: string, verdict: string): object => ({ v: 1, runId, event: 'end', kind, machine: 'mac', sha: SHA, startedAt: T, endedAt: T, verdict, pushed: true });
      appendFileSync(join(d, 'runs.jsonl'), lines([row('push', 'p1', 'green'), row('fix', 'f1', 'fixed')]));
      writeFileSync(join(d, 'pc-gate-history.jsonl'), lines([{ state: 'pass', sha: SHA, jobId: 'g1', updatedAt: '2026-12-01T01:05:00.000Z' }]));
      writeFileSync(join(d, 'nightly-push-status.json'), JSON.stringify({ verdict: 'green', sha: pushSha, pushed: true, finishedAt: T }));
      if (fix) writeFileSync(join(d, 'nightly-fix-status.json'), JSON.stringify({ state: 'fixed', sha: SHA, pushed: true, finishedAt: T }));
      return d;
    }
    it('exits 0 when the old files match the ledger', () => {
      const r = run('verify', [], withStatus());
      expect(r.out.join('\n')).not.toContain('ledger=');
      expect(r.code).toBe(0);
    });
    it('exits 1 with a line when the push status has another sha', () => {
      const r = run('verify', [], withStatus(OTHER));
      expect(r.code).toBe(1);
      expect(r.out).toContain('nightly-push-status.json: sha ledger=aaaaaaa file=bbbbbbb');
    });
    it('exits 1 when a gate history row disagrees', () => {
      const d = withStatus();
      writeFileSync(join(d, 'pc-gate-history.jsonl'), lines([{ state: 'red', sha: SHA, jobId: 'g1', updatedAt: '2026-12-01T01:05:00.000Z' }]));
      const r = run('verify', [], d);
      expect(r.code).toBe(1);
      expect(r.out).toContain('pc-gate-history.jsonl: g1 state ledger=pass file=red');
    });
    it('skips a missing fix status and still exits 0', () => {
      const r = run('verify', [], withStatus(SHA, false));
      expect(r.code).toBe(0);
      expect(r.out).toContain('SKIP nightly-fix-status.json: missing, skipped');
    });
  });
  it('exits 2 when the ledger is empty or missing', () => {
    const d = join(scratch, 'empty');
    mkdirSync(d, { recursive: true });
    expect(run('verify', [], d).code).toBe(2);
    writeFileSync(join(d, 'runs.jsonl'), '');
    expect(run('verify', ['--json'], d).code).toBe(2);
  });
  it('tail rejects a --n that is not an integer >= 1', () => {
    const d = fixture();
    expect(run('tail', ['--n', '1'], d).out).toHaveLength(1);
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const bad of ['0', 'x', '-2', '1e1', '0x10', ' 5', '+5', '5.0', '']) {
      const r = run('tail', ['--n', bad], d);
      expect(r.code).toBe(2);
      expect(r.out).toHaveLength(0);
    }
    expect(err).toHaveBeenCalledTimes(9);
    err.mockRestore();
  });

  it('tail filters by kind and machine', () => {
    const d = fixture();
    expect(run('tail', [], d).out).toHaveLength(2);
    const g = run('tail', ['--kind', 'gate'], d).out;
    expect(g).toHaveLength(1);
    expect(g[0]).toContain('gate');
    expect(run('tail', ['--machine', 'mac'], d).out).toHaveLength(0);
    expect(run('tail', ['--n', '1'], d).out).toHaveLength(1);
  });
});
