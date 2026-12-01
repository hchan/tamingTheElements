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
