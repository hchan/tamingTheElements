import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { main } from '../../tools/ci/run-ledger-verify';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/run-ledger-verify-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});
let n = 0;
const SHA = 'a'.repeat(40);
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
  it('exits 2 when the ledger is empty or missing', () => {
    const d = join(scratch, 'empty');
    mkdirSync(d, { recursive: true });
    expect(run('verify', [], d).code).toBe(2);
    writeFileSync(join(d, 'runs.jsonl'), '');
    expect(run('verify', ['--json'], d).code).toBe(2);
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
