import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { chooseTarget, LAST_GREEN_MAX_AGE_MS } from '../../tools/ci/nightly-target';
import { LEDGER_FILE, readLedger } from '../../tools/ci/pc-run-ledger';
import { overdueLines } from '../../tools/ci/pc-channel-overdue';

const TIP = 'a'.repeat(40);
const GREEN = 'c'.repeat(40);
const fresh = { tip: TIP, lastGreen: GREEN, lastGreenAgeMs: 3_600_000, commitsBehind: 5, isAncestor: true };

describe('chooseTarget (pure)', () => {
  it('tip red, lastGreen fresh: targets lastGreen, no precheck', () => {
    expect(chooseTarget(fresh)).toMatchObject({ sha: GREEN, source: 'last-green', precheck: false, skip: false });
  });
  it('lastGreen stale: tip + precheck', () => {
    expect(chooseTarget({ ...fresh, lastGreenAgeMs: LAST_GREEN_MAX_AGE_MS + 1 })).toMatchObject({ sha: TIP, source: 'tip', precheck: true });
    expect(chooseTarget({ ...fresh, lastGreenAgeMs: LAST_GREEN_MAX_AGE_MS })).toMatchObject({ sha: GREEN });
  });
  it('unknown age: tip + precheck', () => {
    expect(chooseTarget({ ...fresh, lastGreenAgeMs: undefined })).toMatchObject({ sha: TIP, precheck: true });
  });
  it('age-only limit: 111 behind and 1.5 h old is chosen; 7 h old is not; distance may be unknown', () => {
    const r = chooseTarget({ ...fresh, commitsBehind: 111, lastGreenAgeMs: 1.5 * 3_600_000 });
    expect(r).toMatchObject({ sha: GREEN, source: 'last-green', precheck: false });
    expect(r.reason).toContain('111 behind');
    expect(chooseTarget({ ...fresh, commitsBehind: 111, lastGreenAgeMs: 7 * 3_600_000 })).toMatchObject({ sha: TIP, source: 'tip', precheck: true });
    expect(chooseTarget({ ...fresh, commitsBehind: undefined })).toMatchObject({ sha: GREEN });
  });
  it('not an ancestor of main: tip + precheck', () => {
    expect(chooseTarget({ ...fresh, isAncestor: false })).toMatchObject({ sha: TIP, source: 'tip', precheck: true });
  });
  it('no green at all: tip + precheck', () => {
    expect(chooseTarget({ tip: TIP })).toMatchObject({ sha: TIP, precheck: true });
  });
  it('same sha as the previous night: skip; different sha: submit', () => {
    expect(chooseTarget({ ...fresh, prevNightSha: GREEN }).skip).toBe(true);
    expect(chooseTarget({ ...fresh, prevNightSha: TIP }).skip).toBe(false);
    expect(chooseTarget({ tip: TIP, prevNightSha: TIP }).skip).toBe(true);
  });
  it('TTE_NIGHTLY_TARGET=tip restores tip + precheck and never skips', () => {
    expect(chooseTarget({ ...fresh, prevNightSha: TIP, mode: 'tip' })).toMatchObject({ sha: TIP, precheck: true, skip: false });
  });
});

describe('the fix loop is not retargeted', () => {
  it('nightly-fix modules do not import nightly-target (their re-test runs on main tip)', () => {
    for (const f of readdirSync(resolve('tools/ci')).filter((n) => /^nightly-fix.*\.ts$/.test(n))) {
      expect(readFileSync(resolve('tools/ci', f), 'utf8'), f).not.toContain('nightly-target');
    }
  });
});

describe('nightly submit target', () => {
  let dir: string;
  let calls: string[][];
  let gitDir: string;
  // Local 22:15: just before the nightly window in every time zone (CI runs in UTC, where 23:00Z is inside it).
  const EVENING = new Date(2026, 10, 30, 22, 15);
  const ok = (stdout = '', stderr = ''): RunResult => ({ code: 0, stdout, stderr });
  const fakeRun = (cmd: string, args: readonly string[]): RunResult => {
    calls.push([cmd, ...args]);
    if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${TIP}\n`);
    if (cmd === 'git' && args[0] === 'rev-list') return ok('5\n');
    if (cmd === 'corepack' && args.includes('gate:commit')) return ok();
    if (cmd === 'corepack') return ok('detached: pnpm e2e:remote -- --pc-attach raw-9 | --pc-cancel raw-9\n', 'queued raw-9 in cpu-full\n');
    return ok();
  };
  const deps = (env: Record<string, string> = {}): Deps => ({ env, repo: join(dir, 'repo'), statusDir: gitDir, now: () => EVENING, run: (c, a) => fakeRun(c, a), out: () => undefined, err: () => undefined });
  const gate = (): void => { writeFileSync(join(gitDir, 'pc-gate-status.json'), JSON.stringify({ state: 'pass', sha: GREEN, lastGreenSha: GREEN, updatedAt: new Date(EVENING.getTime() - 3 * 3_600_000).toISOString() })); };
  const prevNight = (sha: string, state = 'pass'): void => { writeFileSync(join(gitDir, 'nightly-status.json'), JSON.stringify({ schema: 1, state, sha, rawId: 'raw-1', startedAt: '2026-11-29T23:00:00Z', finishedAt: '2026-11-30T01:00:00Z', exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: '' })); };
  const checkedOut = (): string[] => calls.filter((c) => c[0] === 'git' && (c[1] === 'worktree' || c[1] === 'checkout')).map((c) => c[c.length - 1] ?? '');
  const prechecked = (): boolean => calls.some((c) => c.includes('gate:commit'));

  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-tgt-'));
    gitDir = join(dir, 'gate');
    mkdirSync(gitDir, { recursive: true });
    calls = [];
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('fresh lastGreen: submits it without the Mac precheck', () => {
    gate();
    submit(deps());
    expect(checkedOut()).toEqual([GREEN]);
    expect(prechecked()).toBe(false);
    expect((JSON.parse(readFileSync(join(gitDir, 'nightly-status.json'), 'utf8')) as { sha: string }).sha).toBe(GREEN);
  });
  it('no PC-gate status: tip + precheck (today)', () => {
    submit(deps());
    expect(checkedOut()).toEqual([TIP]);
    expect(prechecked()).toBe(true);
  });
  it('opt-out TTE_NIGHTLY_TARGET=tip: tip + precheck even with a fresh green', () => {
    gate();
    submit(deps({ TTE_NIGHTLY_TARGET: 'tip' }));
    expect(checkedOut()).toEqual([TIP]);
    expect(prechecked()).toBe(true);
  });
  it('same sha as last night: no submit, skip record counts as nightly ran', () => {
    gate();
    prevNight(GREEN);
    submit(deps());
    expect(calls.some((c) => c[0] === 'corepack')).toBe(false);
    const rows = readLedger(join(gitDir, LEDGER_FILE));
    expect(rows).toMatchObject([{ kind: 'e2e-nightly', sha: GREEN, skipped: true, next: 'none' }]);
    expect(overdueLines({ nowMs: new Date(2026, 11, 1, 7, 0).getTime(), runs: rows }).join('\n')).not.toContain('nightly e2e has no record');
    // the previous result stays the one the 02:00 push reads
    expect((JSON.parse(readFileSync(join(gitDir, 'nightly-status.json'), 'utf8')) as { state: string }).state).toBe('pass');
  });
  it('different sha from last night: submits', () => {
    gate();
    prevNight(TIP);
    submit(deps());
    expect(calls.some((c) => c[0] === 'corepack')).toBe(true);
  });
});
