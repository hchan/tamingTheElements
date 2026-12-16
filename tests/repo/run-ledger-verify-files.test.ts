import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FoldedRun } from '../../tools/ci/run-ledger';
import { verifyFiles } from '../../tools/ci/run-ledger-verify-files';

const base = join(process.cwd(), '.scratch', 'run-ledger-verify-files-test');
const SHA_A = 'aaaaaaa1111111';
const SHA_B = 'bbbbbbb2222222';
const FROM = '2026-12-01T00:00:00Z';
const LATER = '2026-12-01T05:00:00Z';

function tmp(): string {
  mkdirSync(base, { recursive: true });
  return mkdtempSync(join(base, 'd-'));
}
function run(over: Record<string, unknown>): FoldedRun {
  return { runId: 'r1', kind: 'push', verdict: 'green', sha: SHA_A, pushed: true, startedAt: LATER, endedAt: LATER, events: [], ...over } as unknown as FoldedRun;
}
function put(dir: string, file: string, o: unknown): void {
  writeFileSync(join(dir, file), JSON.stringify(o));
}

describe('verifyFiles', () => {
  it('skips every file that is absent', () => {
    const r = verifyFiles(tmp(), [], FROM);
    expect(r.mismatches).toEqual([]);
    expect(r.skips).toHaveLength(3);
    expect(r.skips.length).toBeGreaterThan(0);
    expect(r.skips.every((s) => s.endsWith('missing, skipped'))).toBe(true);
  });

  it('matches when ledger and file agree', () => {
    const d = tmp();
    put(d, 'nightly-push-status.json', { finishedAt: LATER, verdict: 'green', pushedSha: SHA_A, pushed: true });
    expect(verifyFiles(d, [run({})], FROM).mismatches).toEqual([]);
  });

  it('reports a state mismatch', () => {
    const d = tmp();
    put(d, 'nightly-push-status.json', { finishedAt: LATER, verdict: 'red', pushedSha: SHA_A, pushed: true });
    expect(verifyFiles(d, [run({})], FROM).mismatches).toEqual(['nightly-push-status.json: state ledger=green file=red']);
  });

  it('reports a sha mismatch', () => {
    const d = tmp();
    put(d, 'nightly-fix-status.json', { finishedAt: LATER, state: 'green', sha: SHA_B, pushed: true });
    expect(verifyFiles(d, [run({ kind: 'fix' })], FROM).mismatches).toEqual(['nightly-fix-status.json: sha ledger=aaaaaaa file=bbbbbbb']);
  });

  it('reports a pushed mismatch', () => {
    const d = tmp();
    put(d, 'nightly-push-status.json', { finishedAt: LATER, verdict: 'green', pushedSha: SHA_A, pushed: false });
    expect(verifyFiles(d, [run({})], FROM).mismatches).toEqual(['nightly-push-status.json: pushed ledger=true file=false']);
  });

  it('skips a status file that predates the ledger', () => {
    const d = tmp();
    put(d, 'nightly-push-status.json', { finishedAt: '2026-11-01T00:00:00Z', verdict: 'red', pushedSha: SHA_B, pushed: false });
    const r = verifyFiles(d, [run({})], FROM);
    expect(r.mismatches).toEqual([]);
    expect(r.skips).toContain('nightly-push-status.json: predates the ledger, skipped');
  });
});

describe('verifyFiles: damaged but parseable files are not silent', () => {
  it('counts history rows without jobId or updatedAt as a skip entry', () => {
    const d = tmp();
    writeFileSync(join(d, 'pc-gate-history.jsonl'), [JSON.stringify({ state: 'red', sha: SHA_A, updatedAt: LATER }), JSON.stringify({ jobId: 'j1', state: 'red', sha: SHA_A })].join('\n') + '\n');
    expect(verifyFiles(d, [], FROM).skips).toContain('pc-gate-history.jsonl: 2 row(s) without jobId/updatedAt');
  });

  it('reports a status file without finishedAt as a mismatch, not as predating the ledger', () => {
    const d = tmp();
    put(d, 'nightly-push-status.json', { verdict: 'red', sha: SHA_A, pushed: false });
    const r = verifyFiles(d, [run({})], FROM);
    expect(r.mismatches).toContain('nightly-push-status.json: finishedAt ledger=n/a file=missing');
    expect(r.skips.some((s) => s.includes('predates'))).toBe(false);
  });
});

describe('verifyFiles: pc-gate-history.jsonl', () => {
  const gate = (over: Record<string, unknown> = {}): FoldedRun => run({ kind: 'gate', runId: 'j1', verdict: 'ok', ...over });
  const row = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ jobId: 'j1', state: 'pass', sha: SHA_A, updatedAt: LATER, ...over });
  const history = (d: string, lines: string[]): void => { writeFileSync(join(d, 'pc-gate-history.jsonl'), lines.join('\n') + '\n'); };
  const only = (d: string, runs: FoldedRun[]): string[] => verifyFiles(d, runs, FROM).mismatches.filter((m) => m.startsWith('pc-gate-history'));

  it('matches when a history row agrees with the ledger', () => {
    const d = tmp();
    history(d, [JSON.stringify(row())]);
    expect(only(d, [gate()])).toEqual([]);
  });

  it('reports a state mismatch (pc-gate-history)', () => {
    const d = tmp();
    history(d, [JSON.stringify(row({ state: 'red' }))]);
    expect(only(d, [gate()])).toEqual(['pc-gate-history.jsonl: j1 state ledger=pass file=red']);
  });

  it('reports a sha mismatch when the states agree', () => {
    const d = tmp();
    history(d, [JSON.stringify(row({ sha: SHA_B }))]);
    expect(only(d, [gate()])).toEqual(['pc-gate-history.jsonl: j1 sha ledger=aaaaaaa file=bbbbbbb']);
  });

  it('reports a history job id that is absent from the ledger', () => {
    const d = tmp();
    history(d, [JSON.stringify(row({ jobId: 'j9' }))]);
    expect(only(d, [gate()])).toEqual(['pc-gate-history.jsonl: j9 row ledger=missing file=present']);
  });

  it('skips malformed and blank lines and rows older than the ledger', () => {
    const d = tmp();
    history(d, ['{"jobId":"j1","sta', '', '42', JSON.stringify(row({ jobId: 'old', updatedAt: '2026-11-01T00:00:00Z' })), JSON.stringify(row())]);
    expect(only(d, [gate()])).toEqual([]);
  });

  it('reports torn lines as a skip entry and counts only invalid JSON', () => {
    const d = tmp();
    history(d, ['{"jobId":"j1","sta', '{"x', '', '42', JSON.stringify(row())]);
    const r = verifyFiles(d, [gate()], FROM);
    expect(r.skips).toContain('pc-gate-history.jsonl: 2 torn line(s)');
    expect(only(d, [gate()])).toEqual([]);
  });

  it('adds no torn entry for a clean history file', () => {
    const d = tmp();
    history(d, [JSON.stringify(row())]);
    expect(verifyFiles(d, [gate()], FROM).skips.some((s) => s.includes('torn'))).toBe(false);
  });
});
