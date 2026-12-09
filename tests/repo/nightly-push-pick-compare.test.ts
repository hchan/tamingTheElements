/** T8 D2: the push picks (second chance, side-branch) are computed from nightly-history.jsonl and from the ledger; a disagreement pushes nothing. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pushLastGreen, type PushDeps } from '../../tools/ci/nightly-push';
import { comparePicks } from '../../tools/ci/nightly-push-source';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { appendRun, type RunRow } from '../../tools/ci/run-ledger';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const E = 'e'.repeat(40);
const T = (h: number): string => `2026-11-3${String(h)}T02:00:00.000Z`;

describe('push picks agree across sources', () => {
  let dir: string;
  beforeEach(() => { mkdirSync(resolve('.scratch'), { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'push-pick-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  const green = (sha: string, raw: string, at: string): string => JSON.stringify(finishStatus(pendingStatus(sha, raw, at), 0, { passed: 3, failed: [], flaky: [] }, [], at, 'PC'));
  const red = (sha: string, raw: string, at: string): string => JSON.stringify(finishStatus(pendingStatus(sha, raw, at), 1, { passed: 1, failed: [{ file: 'tests/e2e/a.spec.ts', title: 'x' }], flaky: [] }, [], at, 'PC'));
  const row = (runId: string, sha: string, verdict: string, at: string): RunRow => ({ v: 1, runId, event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', sha, startedAt: at, endedAt: at, verdict, code: verdict === 'ok' ? 0 : 1, rawId: runId });
  const history = (): void => { writeFileSync(join(dir, 'nightly-history.jsonl'), `${green(A, 'rawA', T(1))}\n${red(B, 'rawB', T(2))}\n`); };
  const agreeing = (): void => { appendRun(dir, row('rawA', A, 'ok', T(1)), 'darwin'); appendRun(dir, row('rawB', B, 'red', T(2)), 'darwin'); };
  const disagreeing = (): void => { appendRun(dir, row('rawE', E, 'ok', '2026-11-29T02:00:00.000Z'), 'darwin'); appendRun(dir, row('rawB', B, 'red', T(2)), 'darwin'); };
  const go = (env: Record<string, string | undefined> = {}): { pushed: boolean; calls: string[]; out: string; status: { pushed: boolean; blockers: string[]; readSource?: { mode: string; fallback?: string } } } => {
    const calls: string[] = [];
    let out = '';
    const d: PushDeps = { env, repo: dir, statusDir: dir, now: () => new Date(2026, 10, 30, 2, 0, 0), out: (s) => { out += s; }, run: (cmd, args) => {
      calls.push(`${cmd} ${args.join(' ')}`);
      const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' });
      if (args[0] === 'rev-list') return ok('2\n');
      if (args[0] === 'merge-base' && args[3] === 'origin/main') return { code: 1, stdout: '', stderr: '' };
      if (args.join(' ') === 'rev-parse HEAD') return ok(`${A}\n`);
      return ok();
    } };
    const pushed = pushLastGreen(d, B, Date.now());
    let status = { pushed: false, blockers: [] as string[] };
    try { status = JSON.parse(readFileSync(join(dir, 'nightly-push-status.json'), 'utf8')) as typeof status; } catch { /* none written */ }
    return { pushed, calls: calls.filter((c) => c.startsWith('git push')), out, status };
  };

  it('agreeing sources push the last green sha as today', () => {
    history(); agreeing();
    const r = go();
    expect(r.pushed).toBe(true);
    expect(r.calls).toEqual([`git push origin ${A}:main`]);
  });

  it('disagreeing sources push nothing and say why', () => {
    history(); disagreeing();
    const r = go();
    expect(r.pushed).toBe(false);
    expect(r.calls).toEqual([]);
    expect(r.status.pushed).toBe(false);
    expect(r.status.blockers).toEqual([`push source disagree: legacy last-green ${A.slice(0, 7)} vs ledger last-green ${E.slice(0, 7)}`]);
    expect(r.status.readSource?.mode).toBe('compare');
  });

  it('TTE_PUSH_READ_LEGACY=1 keeps the old behaviour despite a disagreeing ledger', () => {
    history(); disagreeing();
    const r = go({ TTE_PUSH_READ_LEGACY: '1' });
    expect(r.pushed).toBe(true);
    expect(r.calls).toEqual([`git push origin ${A}:main`]);
  });

  it('TTE_PUSH_READ_LEDGER=1 takes the ledger pick, no disagreement block', () => {
    history(); disagreeing();
    const r = go({ TTE_PUSH_READ_LEDGER: '1' });
    expect(r.pushed).toBe(true);
    expect(r.calls).toEqual([`git push origin ${E}:main`]);
    expect(r.status.readSource?.mode).toBe('ledger');
  });

  it('both mode env vars set: compare, with a warning', () => {
    history(); disagreeing();
    const r = go({ TTE_PUSH_READ_LEGACY: '1', TTE_PUSH_READ_LEDGER: '1' });
    expect(r.pushed).toBe(false);
    expect(r.status.readSource?.mode).toBe('compare');
    expect(r.out).toContain('both set; using compare');
  });

  it('ledger mode with a missing ledger falls back to legacy', () => {
    history();
    const r = go({ TTE_PUSH_READ_LEDGER: '1' });
    expect(r.pushed).toBe(true);
    expect(r.status.readSource?.fallback).toContain('runs.jsonl missing');
  });

  it('a missing ledger uses the legacy pick and logs the unavailable line, no block', () => {
    history();
    const r = go();
    expect(r.pushed).toBe(true);
    expect(r.calls).toEqual([`git push origin ${A}:main`]);
    expect(r.out).toContain('push source: ledger unavailable (runs.jsonl missing); legacy used');
  });

  it('comparePicks: unavailable ledger reports a fallback; differing picks name both sides', () => {
    history();
    const id = (n: number): string => `k${String(n)}`;
    const none = comparePicks({ env: {}, statusDir: dir }, ['x'], (l) => l.length, id);
    expect(none.disagree).toBeUndefined();
    expect(none.readSource.fallback).toBe('runs.jsonl missing');
    expect(none.readSource.diff[0]).toBe('push source: ledger unavailable (runs.jsonl missing); legacy used');
    agreeing();
    const diff = comparePicks({ env: {}, statusDir: dir }, ['x'], (l) => l.length, id);
    expect(diff.disagree).toMatch(/^push source disagree: legacy k1 vs ledger k\d+$/);
  });
});
