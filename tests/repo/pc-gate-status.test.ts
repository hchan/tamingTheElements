import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describe as describeStatus, detailLines, downLine, passesOnMain, queuePlaceText, status, unreadableLine } from '../../tools/ci/pc-gate-status';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { statusFile, type StoredStatus } from '../../tools/ci/pc-gate-store';
import type { Deps } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

const blank = (over: Partial<StoredStatus> = {}): StoredStatus => ({ ...EMPTY_STATUS, rawId: null, jobId: null, updatedAt: '', failure: null, ...over });
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);
/** Local noon: outside the nightly window, so stale-hint branches are reachable. */
const NOON = new Date(2026, 11, 12, 12, 0, 0);
const failure = { detail: ['tests/x.test.ts:3 boom'], tail: [], cause: 'assertion', stage: 'test', exitCode: 1, rawId: 'raw-9', sha: A };

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-status-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function deps(over: Partial<Deps> = {}): { d: Deps; lines: string[]; fb: string[] } {
  const lines: string[] = [];
  const fb: string[] = [];
  const d = {
    dir, worktreesDir: join(dir, 'worktrees'), now: () => NOON, mainSha: () => A, out: (s: string) => { lines.push(s); },
    queue: { ready: () => Promise.resolve(true) },
    fallback: (e: { id: string }) => { fb.push(e.id); },
    ...over,
  } as unknown as Deps;
  return { d, lines, fb };
}
const write = (s: Partial<StoredStatus>): void => { writeFileSync(statusFile(dir), JSON.stringify(blank(s))); };
const queueOf = (ready: () => Promise<boolean>): Deps['queue'] => ({ ready }) as unknown as Deps['queue'];

describe('unreadableLine', () => {
  it('is null when readable and a RED line when corrupt', () => {
    expect(unreadableLine(blank())).toBeNull();
    expect(unreadableLine(blank({ unreadable: 'x: bad json' }))).toContain('RED status file UNREADABLE (corrupt, not a fresh start): x: bad json');
  });
});

describe('describe', () => {
  it('says never run for a blank status', () => {
    expect(describeStatus(blank())).toBe('pc-gate: never run sha - lastGreen -');
  });
  it('shows UNREADABLE over the state', () => {
    expect(describeStatus(blank({ state: 'pass', unreadable: 'e' }))).toMatch(/^pc-gate: UNREADABLE /);
  });
  it('shortens shas, lists at most 5 failed files, shows freeze and not-run streak', () => {
    const s = blank({ state: 'red', sha: A, lastGreenSha: B, failed: ['1', '2', '3', '4', '5', '6'], freeze: { on: true, reason: 'red on main' }, notRunStreak: 3 });
    expect(describeStatus(s)).toBe('pc-gate: red sha aaaaaaa lastGreen bbbbbbb failed 1, 2, 3, 4, 5 FREEZE (red on main) NOT-RUN x3');
  });
  it('omits NOT-RUN below the streak threshold', () => {
    expect(describeStatus(blank({ state: 'not-run', notRunStreak: 2 }))).not.toContain('NOT-RUN');
  });
  it('marks STALE only when the sha differs from main', () => {
    expect(describeStatus(blank({ state: 'red', sha: A }), B)).toContain(`STALE (main is ${B.slice(0, 7)})`);
    expect(describeStatus(blank({ state: 'red', sha: A }), A)).not.toContain('STALE');
    expect(describeStatus(blank({ state: 'red', sha: A }))).not.toContain('STALE');
    expect(describeStatus(blank({ state: 'red', sha: null }), B)).not.toContain('STALE');
  });
});

describe('detailLines', () => {
  it('is empty after a pass', () => {
    expect(detailLines(blank({ state: 'pass', failure }))).toEqual([]);
  });
  it('gives label, stage line and detail for a red', () => {
    const l = detailLines(blank({ state: 'red', failure }));
    expect(l[0]).toBe('failures from raw-9 on aaaaaaa');
    expect(l[1]).toBe('stage test exit 1: assertion');
    expect(l).toContain('  tests/x.test.ts:3 boom');
  });
  it('puts the pending line first and is empty without a failure', () => {
    expect(detailLines(blank({ state: 'pending', sha: A, rawId: 'raw-1' }))).toEqual(['pending job raw-1 on aaaaaaa']);
    expect(detailLines(blank({ state: 'pending', sha: A, failure }))[0]).toBe('pending job ? on aaaaaaa');
    expect(detailLines(blank({ state: 'red' }))).toEqual([]);
  });
});

describe('passesOnMain', () => {
  const red = blank({ state: 'red', sha: A, lastGreenSha: B });
  const anc = (a: string, b: string): boolean => (a === A && b === B) || (a === B && b === C);
  it('returns the later green when it contains the failed sha and is on main', () => {
    expect(passesOnMain(red, C, anc)).toBe(B);
    expect(passesOnMain({ ...red, state: 'not-run' }, C, anc)).toBe(B);
  });
  it('returns null without head, isAncestor, sha or a failed state', () => {
    expect(passesOnMain(red, undefined, anc)).toBeNull();
    expect(passesOnMain(red, C, undefined)).toBeNull();
    expect(passesOnMain({ ...red, sha: null }, C, anc)).toBeNull();
    expect(passesOnMain({ ...red, state: 'pass' }, C, anc)).toBeNull();
    expect(passesOnMain({ ...red, state: 'pending' }, C, anc)).toBeNull();
  });
  it('returns null when lastGreen is missing, equals the sha, or ancestry fails or throws', () => {
    expect(passesOnMain({ ...red, lastGreenSha: null }, C, anc)).toBeNull();
    expect(passesOnMain({ ...red, lastGreenSha: A }, C, anc)).toBeNull();
    expect(passesOnMain(red, C, () => false)).toBeNull();
    expect(passesOnMain(red, C, (a) => a === A)).toBeNull();
    expect(passesOnMain(red, C, () => { throw new Error('no such commit'); })).toBeNull();
  });
});

describe('downLine', () => {
  it('passes the verdict through, treats a throw or a missing check as unknown', async () => {
    expect(await downLine(deps({ pcDown: () => Promise.resolve('PC down') }).d)).toBe('PC down');
    expect(await downLine(deps({ pcDown: () => Promise.reject(new Error('x')) }).d)).toBeUndefined();
    expect(await downLine(deps({ pcDown: undefined }).d)).toBeUndefined();
  });
});

describe('status', () => {
  it('reads builder checks only from the injected worktreesDir (never the real .claude/worktrees)', async () => {
    mkdirSync(join(dir, 'worktrees', 'wt-a', '.scratch'), { recursive: true });
    writeFileSync(join(dir, 'worktrees', 'wt-a', '.scratch', 'cb.log'), 'gate: submitted raw-20261212-115000-unit-aa for abc1234\nrc=0\n');
    const { d, lines } = deps();
    expect(await status(d)).toBe(0);
    expect(lines.filter((l) => l.includes('worktree '))).toEqual(['pc-gate: worktree wt-a: check DONE 0 job raw-20261212-115000-unit-aa for abc1234\n']);
  });
  it('missing file: never run, exit 0, no UNREADABLE line', async () => {
    const { d, lines } = deps();
    expect(await status(d)).toBe(0);
    expect(lines).toEqual(['pc-gate: never run sha - lastGreen -\n']);
  });
  it('corrupt file: RED UNREADABLE line before the describe line', async () => {
    writeFileSync(statusFile(dir), '{not json');
    const { d, lines } = deps();
    expect(await status(d)).toBe(0);
    expect(lines[0]).toContain('RED status file UNREADABLE');
    expect(lines[1]).toMatch(/^pc-gate: UNREADABLE /);
  });
  it('green on main: one line, no detail or hints', async () => {
    write({ state: 'pass', sha: A, lastGreenSha: A, updatedAt: NOON.toISOString() });
    const { d, lines } = deps();
    await status(d);
    expect(lines).toEqual(['pc-gate: pass sha aaaaaaa lastGreen aaaaaaa\n']);
  });
  it('red with detail and priority; mainSha throwing leaves no STALE', async () => {
    write({ state: 'red', sha: A, failed: ['t.test.ts'], failure, rawId: 'raw-9', sentPriority: 'high', queuePlace: 'queued', updatedAt: NOON.toISOString() });
    const { d, lines } = deps({ mainSha: () => { throw new Error('git'); } });
    await status(d);
    const text = lines.join('');
    expect(text).toContain('pc-gate: red sha aaaaaaa lastGreen - failed t.test.ts\n');
    expect(text).toContain('last submit priority high, queue place done (red, collected 12:00)');
    expect(text).toContain('failures from raw-9 on aaaaaaa');
    expect(text).toContain('  tests/x.test.ts:3 boom');
    expect(text).not.toContain('STALE');
  });
  it('pending job: stored running but the listing says place 2 prints queued 2', async () => {
    write({ state: 'pending', sha: A, rawId: 'raw-1', sentPriority: 'top', queuePlace: 'running', updatedAt: NOON.toISOString() });
    const { d, lines } = deps({ queue: { ready: () => Promise.resolve(true), ahead: () => Promise.resolve(1) } as unknown as Deps['queue'] });
    await status(d);
    expect(lines.join('')).toContain('queue place queued 2');
  });
  it('pending job: listing unavailable keeps the stored value marked stale', async () => {
    write({ state: 'pending', sha: A, rawId: 'raw-1', sentPriority: 'top', queuePlace: 'running', updatedAt: NOON.toISOString() });
    const { d, lines } = deps({ queue: { ready: () => Promise.resolve(true), ahead: () => Promise.reject(new Error('x')) } as unknown as Deps['queue'] });
    await status(d);
    expect(lines.join('')).toContain('queue place running (stale)');
  });
  it('red collected status with stored running never says running', async () => {
    write({ state: 'red', sha: A, rawId: 'raw-9', sentPriority: 'top', queuePlace: 'running', failure, updatedAt: NOON.toISOString() });
    const { d, lines } = deps();
    await status(d);
    const line = lines.find((l) => l.includes('queue place')) ?? '';
    expect(line).not.toContain('running');
    expect(line).toContain('queue place done (red, collected 12:00)');
  });
  it('queuePlaceText formats live, stale and unknown', () => {
    expect(queuePlaceText('running', 0)).toBe('running');
    expect(queuePlaceText('running', 3)).toBe('queued 4');
    expect(queuePlaceText('queued', undefined)).toBe('queued (stale)');
    expect(queuePlaceText(undefined, undefined)).toBe('unknown');
  });
  it('priority line says unknown queue place when absent', async () => {
    write({ state: 'pending', sha: A, sentPriority: 'low', updatedAt: NOON.toISOString() });
    const { d, lines } = deps();
    await status(d);
    expect(lines.join('')).toContain('queue place unknown');
  });
  it('stale red: already-passes line and the start-fresh hint', async () => {
    write({ state: 'red', sha: A, lastGreenSha: B, failure, updatedAt: NOON.toISOString() });
    const { d, lines } = deps({ mainSha: () => C, isAncestor: (a, b) => (a === A && b === B) || (a === B && b === C) });
    await status(d);
    const text = lines.join('');
    expect(text).toContain('PC up');
    expect(text).toContain('already passes on main bbbbbbb');
    expect(text).toContain('start fresh: pnpm pc:gate submit --force');
  });
  it('stale red inside the nightly window uses d.now(): quiet-hours hint, no start-fresh', async () => {
    const night = new Date(2026, 11, 12, 23, 30, 0);
    write({ state: 'red', sha: A, updatedAt: night.toISOString() });
    const { d, lines } = deps({ now: () => night, mainSha: () => C });
    await status(d);
    const text = lines.join('');
    expect(text).toContain('quiet hours until 07:00');
    expect(text).not.toContain('start fresh');
  });
  it('PC down: prints the down line, skips the probe, start-fresh and tick hints', async () => {
    write({ state: 'red', sha: A, updatedAt: '2026-12-12T00:00:00.000Z' });
    let probed = false;
    const { d, lines } = deps({ mainSha: () => C, pcDown: () => Promise.resolve('unreachable 5 min'), queue: queueOf(() => { probed = true; return Promise.resolve(true); }) });
    await status(d);
    const text = lines.join('');
    expect(probed).toBe(false);
    expect(text).toContain('PC down (same verdict as pc:probe): unreachable 5 min');
    expect(text).not.toContain('start fresh');
    expect(text).not.toContain('STALE: no tick');
  });
  it('pending: probes and prints PC up or down', async () => {
    write({ state: 'pending', sha: A, rawId: 'raw-1', pendingSince: NOON.getTime(), updatedAt: NOON.toISOString() });
    const up = deps();
    await status(up.d);
    expect(up.lines[0]).toBe('pc-gate: PC up\n');
    expect(up.lines.join('')).toContain('pending job raw-1 on aaaaaaa');
    const down = deps({ queue: queueOf(() => Promise.resolve(false)) });
    await status(down.d);
    expect(down.lines[0]).toBe('pc-gate: PC down\n');
  });
  it('unreachable state prints the unreachable line', async () => {
    write({ state: 'unreachable', sha: A, unreachableSince: NOON.getTime(), unreachableJob: 'j1', updatedAt: NOON.toISOString() });
    const { d, lines } = deps();
    await status(d);
    expect(lines.join('')).toMatch(/PC unreachable since \d\d:\d\d, last job j1 unknown/);
  });
  it('probe throwing prints the fallback with cached age and logs it', async () => {
    write({ state: 'pending', sha: A, updatedAt: new Date(NOON.getTime() - 10 * 60_000).toISOString(), pendingSince: NOON.getTime() });
    const { d, lines, fb } = deps({ queue: queueOf(() => Promise.reject(new Error('ssh'))) });
    await status(d);
    const text = lines.join('');
    expect(text).toContain('pc-gate: PC down\n');
    expect(text).toContain('status fallback: PC probe failed; last cached state (10 min old): pc-gate: pending');
    expect(fb).toEqual(['status-fallback']);
  });
  it('probe timing out prints the fallback with unknown age for a bad updatedAt', async () => {
    write({ state: 'pending', sha: A, updatedAt: '', pendingSince: NOON.getTime() });
    const { d, lines, fb } = deps({ probeTimeoutMs: 5, queue: queueOf(() => new Promise<boolean>(() => undefined)) });
    await status(d);
    const text = lines.join('');
    expect(text).toContain('pc-gate: PC probe unavailable\n');
    expect(text).toContain('PC probe timed out; last cached state (unknown age)');
    expect(fb).toEqual(['status-fallback']);
  });
  it('a throwing fallback sink never breaks status', async () => {
    write({ state: 'pending', sha: A, pendingSince: NOON.getTime(), updatedAt: NOON.toISOString() });
    const { d } = deps({ queue: queueOf(() => Promise.reject(new Error('x'))), fallback: () => { throw new Error('sink'); } });
    expect(await status(d)).toBe(0);
  });
  it('no tick for over an hour at noon prints the STALE no-tick line', async () => {
    write({ state: 'pass', sha: A, updatedAt: new Date(NOON.getTime() - 120 * 60_000).toISOString() });
    const { d, lines } = deps();
    await status(d);
    expect(lines.join('')).toContain('STALE: no tick for 120 min');
  });
});
