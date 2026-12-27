import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { secondChancePick, type HistoryGit } from '../../tools/ci/nightly-push-history';
import * as push from '../../tools/ci/nightly-push';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const G = 'a'.repeat(40);
const T = 'b'.repeat(40);
const SPEC = 'tests/e2e/x.spec.ts';

function st(sha: string, state: NightlyStatus['state'], over: Partial<NightlyStatus> = {}): string {
  const s: NightlyStatus = { schema: 1, state, sha, rawId: 'r', startedAt: 's', finishedAt: 'f', exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '', ...over };
  return JSON.stringify(s);
}
const RED = { unrecorded: [{ file: SPEC, title: 'new red' }], failed: [{ file: SPEC, title: 'new red' }] };

describe('secondChancePick (pick chain of pushLastGreen)', () => {
  let dir: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-push-history-test-'));
    mkdirSync(join(dir, 'tests/e2e'), { recursive: true });
    // The red spec imports nothing, so a diff elsewhere is unrelated to it.
    writeFileSync(join(dir, SPEC), "import { test } from '@playwright/test';\n");
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** Fake git: `ancestors` holds "a>b" pairs for which `a` is an ancestor of `b`; `diff` is the changed-file list (undefined: diff fails). */
  const gitOf = (ancestors: string[], diff?: string[]): HistoryGit => ({
    env: {},
    repo: dir,
    run: (_cmd, args) => {
      if (args[0] === 'merge-base') return { code: ancestors.includes(`${args[2] ?? ""}>${args[3] ?? ""}`) ? 0 : 1, stdout: '', stderr: '' };
      if (args[0] === 'diff') return diff ? { code: 0, stdout: diff.join('\n'), stderr: '' } : { code: 1, stdout: '', stderr: '' };
      return { code: 0, stdout: '', stderr: '' };
    },
  });

  it('not-run: tonight produced no results and no green run can fast-forward', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'not-run')], T, gitOf([]));
    expect(p.kind).toBe('not-run');
    expect(p.sha).toBe(T);
  });

  it('not-run tonight, origin/main an ancestor of last green G: pushes last-green G', () => {
    for (const state of ['not-run', 'pending'] as const) {
      const p = secondChancePick([st(G, 'pass'), st(T, state)], T, gitOf([`origin/main>${G}`]));
      expect(p.kind).toBe('last-green');
      expect(p.sha).toBe(G);
    }
  });

  it('not-run tonight, G already contained in origin/main: stays not-run', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'not-run')], T, gitOf([`origin/main>${G}`, `${G}>origin/main`]));
    expect(p).toEqual({ kind: 'not-run', sha: T });
  });

  it('unrelated: tonight reds share nothing with the diff since the last green run', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'red', RED)], T, gitOf([`origin/main>${G}`], ['docs/other.md']));
    expect(p.kind).toBe('unrelated');
    expect(p.sha).toBe(T);
  });

  it('a game code change is never unrelated: the last green run is the target, not the red sha (2026-12-27, ada9a57)', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'red', RED)], T, gitOf([`origin/main>${G}`], ['src/ui/screens/help.ts']));
    expect(p.kind).toBe('last-green');
    expect(p.sha).toBe(G);
    const none = secondChancePick([st(G, 'pass'), st(T, 'red', RED)], T, gitOf([`${G}>origin/main`], ['src/ui/screens/help.ts']));
    expect(none.kind).toBe('stale');
  });

  it('last-green: the newest clean run origin/main can fast-forward to', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'red', RED)], T, gitOf([`origin/main>${G}`]));
    expect(p.kind).toBe('last-green');
    expect(p.sha).toBe(G);
    expect(p.rule).toBeUndefined();
  });

  it('stale: a clean run already contained in origin/main is no target (no fresh target)', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'red', RED)], T, gitOf([`${G}>origin/main`]));
    expect(p.kind).toBe('stale');
    expect(p.staleBehind).toBe(true);
    expect(p.sha).toBe(G);
  });

  it('carried: no clean run, every red was already red in the previous run', () => {
    const p = secondChancePick([st('c'.repeat(40), 'red', RED), st(T, 'red', RED)], T, gitOf([]));
    expect(p.kind).toBe('carried');
    expect(p.sha).toBe(T);
  });

  it('stale: the last green run diverged from origin/main and nothing carried over', () => {
    const p = secondChancePick([st(G, 'pass'), st(T, 'red', RED)], T, gitOf([]));
    expect(p.kind).toBe('stale');
    expect(p.sha).toBe(G);
    expect(p.staleBehind).toBe(false);
  });

  it('none: no clean run and no carried-over red', () => {
    const p = secondChancePick([st(T, 'red', RED)], T, gitOf([]));
    expect(p).toEqual({ kind: 'none', sha: '' });
  });

  it('keeps the moved names importable from nightly-push', () => {
    for (const n of ['lastCleanRun', 'lastPushableRun', 'carriedOverRed', 'unrelatedRed', 'tonightNotRun', 'readImportsFrom', 'nightVerdict', 'secondChancePick'] as const) {
      expect(typeof push[n]).toBe('function');
    }
  });
});
