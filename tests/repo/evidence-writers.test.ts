import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readEvidence } from '../../tools/ci/evidence';
import { collect, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { recordEvidence } from '../../tools/ci/nightly-precheck';
import { collect as pcCollect } from '../../tools/ci/pc-gate-collect';
import type { StoredStatus } from '../../tools/ci/pc-gate-store';
import { tick, type Deps as PcDeps, type GateQueue } from '../../tools/ci/pc-gate';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('b');
const TREE = 'c'.repeat(40);
let dir: string;
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'evidence-writers-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'repo', 'tools', 'ci'), { recursive: true });
});
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' });
const ledger = (): ReturnType<typeof readEvidence> => readEvidence(join(dir, 'gate', 'evidence.jsonl'));

function nd(run: (cmd: string, args: readonly string[], env: Record<string, string | undefined>) => RunResult): Deps {
  return {
    env: {}, repo: join(dir, 'repo'), statusDir: join(dir, 'gate'), now: () => new Date('2026-11-20T06:00:00Z'),
    run: (cmd, args, _cwd, e) => run(cmd, args, e), out: () => undefined, err: () => undefined,
  };
}
const git = (cmd: string, args: readonly string[]): RunResult | undefined => {
  if (cmd !== 'git') return undefined;
  if (args[0] === 'rev-parse') return ok(`${args[1]?.endsWith('^{tree}') ? TREE : SHA}\n`);
  return ok();
};
const submitRun = (gate: number) => (cmd: string, args: readonly string[]): RunResult =>
  git(cmd, args) ?? (args.includes('gate:commit') ? { code: gate, stdout: '', stderr: '' } : args.includes('--full') ? { code: 0, stdout: 'raw-9 queued\n', stderr: '' } : ok());

describe('precheck evidence', () => {
  it('records a gate-commit row from mac-nightly (ok)', () => {
    submit(nd(submitRun(0)));
    expect(ledger()).toEqual([expect.objectContaining({ sha: SHA, tree: TREE, check: 'gate-commit', verdict: 'ok', coverage: 'full', ranOn: 'mac-nightly' })]);
  });
  it('records red when the gate fails, without changing the submit exit code', () => {
    expect(submit(nd(submitRun(1)))).toBe(0);
    expect(ledger().map((r) => r.verdict)).toContain('red');
  });
});

describe('collect evidence (e2e-full)', () => {
  const run = (code: number, results: unknown) => (cmd: string, args: readonly string[], e: Record<string, string | undefined>): RunResult => {
    const g = git(cmd, args);
    if (g) return g;
    if (args.includes('--pc-attach')) {
      const to = e['PLAYWRIGHT_JSON_OUTPUT_FILE'];
      if (to) writeFileSync(to, JSON.stringify(results));
      return { code, stdout: '', stderr: 'e2e ran on: PC (queue job raw-9) -> exit\n' };
    }
    return submitRun(0)(cmd, args);
  };
  const seed = (): void => { submit(nd(submitRun(0))); rmSync(join(dir, 'gate', 'evidence.jsonl'), { force: true }); };
  const red = { suites: [{ file: 'a.spec.ts', specs: [{ title: 'boom', file: 'a.spec.ts', tests: [{ status: 'unexpected' }] }] }] };
  it('records ok on a green run', () => {
    seed();
    collect(nd(run(0, { suites: [{ file: 'a', specs: [{ title: 't', file: 'a', tests: [{ status: 'expected' }] }] }] })));
    expect(ledger()).toEqual([expect.objectContaining({ sha: SHA, tree: TREE, check: 'e2e-full', verdict: 'ok' })]);
    expect(ledger()[0]?.knownRed).toBeUndefined();
  });
  it('a red run with an unrecorded failure is not knownRed', () => {
    seed();
    collect(nd(run(1, red)));
    expect(ledger()).toEqual([expect.objectContaining({ check: 'e2e-full', verdict: 'red' })]);
    expect(ledger()[0]?.knownRed).toBeUndefined();
  });
  it('a red run whose failures are all in known-red.json gets knownRed true', () => {
    writeFileSync(join(dir, 'repo', 'tools/ci/known-red.json'), JSON.stringify({ schema: 1, entries: [{ file: 'a.spec.ts', titleIncludes: 'boom', tier: 'P2', firstSeen: '2026-11-28', idea: 'x', status: 'open', note: 'n' }] }));
    seed();
    collect(nd(run(1, red)));
    expect(ledger()).toEqual([expect.objectContaining({ check: 'e2e-full', verdict: 'red', knownRed: true })]);
  });
});

describe('recordEvidence', () => {
  it('never throws and skips a missing tree', () => {
    const row = { sha: SHA, check: 'gate-commit' as const, verdict: 'ok' as const, coverage: 'full' as const, ranOn: 'x', at: 'now', logRef: 'l' };
    expect(() => { recordEvidence(join(dir, 'gate'), row, () => { throw new Error('no git'); }); }).not.toThrow();
    recordEvidence(join(dir, 'gate'), row, () => '');
    expect(ledger()).toEqual([]);
  });
  it('never throws when the ledger path is unwritable (a directory)', () => {
    const row = { sha: SHA, check: 'gate-commit' as const, verdict: 'ok' as const, coverage: 'full' as const, ranOn: 'x', at: 'now', logRef: 'l' };
    mkdirSync(join(dir, 'gate', 'evidence.jsonl'), { recursive: true });
    expect(() => { recordEvidence(join(dir, 'gate'), row, () => TREE); }).not.toThrow();
  });
});

describe('pc-gate collect evidence', () => {
  const q = (rc: number): GateQueue => ({
    ready: () => Promise.resolve(true), submit: (id) => Promise.resolve(`raw-${id}`), poll: () => Promise.resolve(rc),
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
  });
  const pd = (queue: GateQueue): PcDeps => ({
    env: {}, repo: dir, dir: join(dir, 'gate'), now: () => new Date(2026, 10, 27, 12, 0), mainSha: () => 'aaa1111', prepare: () => undefined,
    queue, optIn: () => true, newId: () => 'id1', out: () => undefined, treeOf: () => TREE,
  });
  it('writes a gate-commit row from pc for a finished job', async () => {
    await tick(pd(q(0)));
    await tick(pd(q(0)));
    expect(readEvidence(join(dir, 'gate', 'evidence.jsonl'))).toEqual([expect.objectContaining({ sha: 'aaa1111', tree: TREE, check: 'gate-commit', verdict: 'ok', ranOn: 'pc' })]);
  });
  it('writes red for rc 1', async () => {
    await tick(pd(q(1)));
    await tick(pd(q(1)));
    expect(readEvidence(join(dir, 'gate', 'evidence.jsonl')).map((r) => r.verdict)).toEqual(['red']);
  });
  it('writes infra-lost for an infra-lost rc (124)', async () => {
    await tick(pd(q(124)));
    await tick(pd(q(124)));
    expect(readEvidence(join(dir, 'gate', 'evidence.jsonl')).map((r) => r.verdict)).toEqual(['infra-lost']);
  });
  it('writes a not-run row for a stale pending job that is cancelled', async () => {
    const pending: GateQueue = { ...q(0), poll: () => Promise.resolve(undefined), queued: () => Promise.resolve(true) };
    let at = new Date(2026, 10, 27, 12, 0);
    let main = 'aaa1111';
    const d: PcDeps = { ...pd(pending), now: () => at, mainSha: () => main };
    await tick(d);
    at = new Date(2026, 10, 27, 12, 40);
    main = 'bbb2222';
    await tick(d);
    expect(readEvidence(join(dir, 'gate', 'evidence.jsonl'))).toEqual([expect.objectContaining({ sha: 'aaa1111', tree: TREE, check: 'gate-commit', verdict: 'not-run', ranOn: 'pc' })]);
  });
  it('writes a not-run row when a pending status has no job id', async () => {
    const s = { state: 'pending', sha: 'aaa1111', rawId: null, jobId: null, failure: null, updatedAt: '2026-11-27T12:00:00.000Z' } as unknown as StoredStatus;
    await pcCollect(pd(q(0)), s);
    expect(readEvidence(join(dir, 'gate', 'evidence.jsonl'))).toEqual([expect.objectContaining({ sha: 'aaa1111', tree: TREE, check: 'gate-commit', verdict: 'not-run', ranOn: 'pc' })]);
  });
});
