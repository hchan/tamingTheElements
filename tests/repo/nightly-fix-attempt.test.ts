import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attemptAndVerify } from '../../tools/ci/nightly-fix-attempt';
import { NIGHT_SPEND_CAP_USD, ROUND_BUDGET_USD, type FailureResult } from '../../tools/ci/nightly-fix-logic';
import type { PrepCtx } from '../../tools/ci/nightly-fix-prep';
import type { FixRun } from '../../tools/ci/nightly-fix-types';

const HEAD0 = '1'.repeat(40);
const SHA = '2'.repeat(40);
const NOON = new Date(2026, 10, 20, 12, 0, 0).getTime();
const ok = (stdout = ''): FixRun => ({ code: 0, stdout, stderr: '' });

let dir: string;
beforeEach(() => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  dir = mkdtempSync(join(process.cwd(), '.scratch', 'nfa-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

interface Script {
  preflight?: FixRun;
  head?: string; // HEAD after the agent ran
  names?: string; // staged names, NUL separated
  diff?: string;
  now?: number;
}
function ctx(s: Script = {}): { c: PrepCtx; log: string[]; blockers: () => string[] } {
  const log: string[] = [];
  let bl: string[] = [];
  const results: FailureResult[] = [];
  let claudeN = 0;
  let revParseN = 0;
  const sh: PrepCtx['sh'] = (_cwd, cmd, args) => {
    log.push([cmd, ...args].join(' '));
    if (cmd === 'claude') return ++claudeN === 1 ? (s.preflight ?? ok('ok')) : ok('VERDICT: fixed');
    return ok('');
  };
  const git: PrepCtx['git'] = (_cwd, ...a) => {
    log.push(`git ${a.join(' ')}`);
    if (a[0] === 'rev-parse') return ok(++revParseN === 1 ? HEAD0 : (s.head ?? HEAD0));
    if (a[0] === 'rev-list') return ok('0');
    if (a[0] === 'diff' && a.includes('--name-only')) return ok(s.names ?? '');
    if (a[0] === 'diff') return ok(s.diff ?? '');
    return ok('');
  };
  const c = {
    d: { statusDir: dir, repo: dir, env: {}, now: () => new Date(s.now ?? NOON), out: () => undefined },
    st: { sha: SHA, failed: [] },
    json: undefined,
    results,
    life: { prepared: true, mergePrepared: false, keep: false, threw: false, branch: 'b', tip: SHA },
    stamp: '2026-11-20',
    branch: 'nightly-fix/2026-11-20',
    startMs: NOON,
    fixWt: dir,
    mergeWt: join(dir, 'm'),
    sh,
    git,
    done: (_p: boolean, b: string[]) => {
      bl = b;
      return 1;
    },
    todo: [{ file: 'tests/e2e/a.spec.ts', title: 'opens', message: '', tracePath: '' }],
  } as unknown as PrepCtx;
  return { c, log, blockers: () => bl };
}
const claudeCalls = (log: string[]): number => log.filter((l) => l.startsWith('claude')).length;
const reran = (log: string[]): boolean => log.some((l) => l.startsWith('corepack'));

describe('attemptAndVerify decisions (fake ctx)', () => {
  it('stops on a failed auth preflight before any round is spent', () => {
    const t = ctx({ preflight: { code: 1, stdout: '', stderr: 'Not logged in /login' } });
    expect(attemptAndVerify(t.c)).toBe(1);
    expect(t.blockers().join(' ')).toContain('claude not authenticated');
    expect(claudeCalls(t.log)).toBe(1);
  });

  it('records needs-human when the agent moved HEAD, and resets', () => {
    const t = ctx({ head: '3'.repeat(40) });
    attemptAndVerify(t.c);
    expect(t.c.results[0]).toMatchObject({ outcome: 'needs-human', reason: 'the agent moved HEAD' });
    expect(t.log).toContain(`git reset --hard ${HEAD0}`);
  });

  it('records needs-human for a diff that adds a skip marker, with no re-run', () => {
    const t = ctx({ names: 'tests/e2e/a.spec.ts\0', diff: '+  test.skip("x", () => {});' });
    attemptAndVerify(t.c);
    expect(t.c.results[0]?.outcome).toBe('needs-human');
    expect(t.c.results[0]?.reason).toContain('skip');
    expect(reran(t.log)).toBe(false);
  });

  it('never re-runs or commits when the agent touched a forbidden path', () => {
    const t = ctx({ names: 'package.json\0' });
    attemptAndVerify(t.c);
    expect(t.c.results[0]?.outcome).not.toBe('fixed');
    expect(t.log.some((l) => l.startsWith('git commit'))).toBe(false);
    expect(reran(t.log)).toBe(false);
  });

  it('starts no claude round when the night spend cap is already used', () => {
    writeFileSync(join(dir, 'nightly-fix-spend.json'), JSON.stringify({ date: '2026-11-20', rounds: NIGHT_SPEND_CAP_USD / ROUND_BUDGET_USD }));
    const t = ctx();
    attemptAndVerify(t.c);
    expect(claudeCalls(t.log)).toBe(1); // the preflight only
    expect(t.c.results[0]?.outcome).toBe('unfixed');
    expect(t.c.results[0]?.reason).toContain('spend cap');
    expect(t.blockers().join(' ')).toContain('spend cap');
  });

  it('starts no round past the hard stop', () => {
    const t = ctx({ now: new Date(2026, 10, 20, 23, 0, 0).getTime() });
    attemptAndVerify(t.c);
    expect(claudeCalls(t.log)).toBe(1); // the preflight only
    expect(t.blockers().join(' ')).toContain('the hard stop passed before the next verify round');
  });
});

describe('attemptAndVerify staged re-run (idea nightly-fix-rerun-snapshot-99)', () => {
  it('commits the staged fix temporarily before the PC re-run and soft-resets after it', () => {
    const t = ctx({ names: 'tests/e2e/a.spec.ts\0', diff: '+x' });
    attemptAndVerify(t.c);
    const at = (p: (l: string) => boolean): number => t.log.findIndex(p);
    const commit = at((l) => l.startsWith('git commit --no-verify'));
    const run = at((l) => l.startsWith('corepack'));
    const undo = at((l) => l === `git reset --soft ${HEAD0}`);
    expect(commit).toBeGreaterThan(-1);
    expect(run).toBeGreaterThan(commit);
    expect(undo).toBeGreaterThan(run);
  });
});
