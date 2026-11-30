import { describe, expect, it } from 'vitest';
import {
  EMPTY_STATUS, HISTORY_CAP, appendHistory, decide, expireStale, finish, inNightlyWindow, needsReportLine, submitted, tickStale,
  type PcGateStatus,
} from '../../tools/ci/pc-gate-logic';

const at = (h: number, m = 0) => new Date(2026, 10, 27, h, m);
const base = { mainSha: 'bbb', status: { ...EMPTY_STATUS, sha: 'aaa', state: 'pass' as const }, nightly: 'idle' as const, optIn: true };

describe('inNightlyWindow edges', () => {
  it.each([[22, 29, false], [22, 30, true], [23, 0, true], [0, 0, true], [6, 59, true], [7, 0, false], [12, 0, false]])(
    '%i:%i -> %s', (h, m, want) => { expect(inNightlyWindow(at(h, m))).toBe(want); });
});

describe('decide skip rules', () => {
  it('runs on a new sha', () => { expect(decide({ ...base, now: at(12) }).action).toBe('run'); });
  it('skips without opt-in', () => { expect(decide({ ...base, now: at(12), optIn: false })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('opt-out') as string) }); });
  it('skips 22:30', () => { expect(decide({ ...base, now: at(22, 30) }).action).toBe('skip'); });
  it('runs 22:29', () => { expect(decide({ ...base, now: at(22, 29) }).action).toBe('run'); });
  it('skips 06:59, runs 07:00', () => {
    expect(decide({ ...base, now: at(6, 59) }).action).toBe('skip');
    expect(decide({ ...base, now: at(7, 0) }).action).toBe('run');
  });
  it('skips when nightly pending', () => { expect(decide({ ...base, now: at(12), nightly: 'pending' })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('nightly') as string) }); });
  it('skips an already tested sha', () => { expect(decide({ ...base, now: at(12), mainSha: 'aaa' })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('already tested') as string) }); });
  it('retries the same sha after not-run', () => {
    const status = { ...base.status, sha: 'bbb', state: 'not-run' as const };
    expect(decide({ ...base, now: at(12), status }).action).toBe('run');
  });
  it('annotates risk via classify', () => {
    expect(decide({ ...base, now: at(12), changedPaths: ['src/core/x.ts'] })).toMatchObject({ action: 'run', risk: 'risky' });
    expect(decide({ ...base, now: at(12), changedPaths: ['docs/a.md'] })).toMatchObject({ risk: 'safe' });
  });
});

describe('pending handling', () => {
  const pend = (min: number): PcGateStatus => ({ ...EMPTY_STATUS, sha: 'aaa', state: 'pending', pendingSince: at(12).getTime() - min * 60_000 });
  it('collects, never submits a second job', () => { expect(decide({ ...base, now: at(12), status: pend(10) }).action).toBe('collect'); });
  it('60 min is still fresh, 61 is stale', () => {
    expect(decide({ ...base, now: at(12), status: pend(60) }).action).toBe('collect');
    expect(decide({ ...base, now: at(12), status: pend(61) }).action).toBe('cancel-stale');
  });
  it('collects inside the nightly window', () => { expect(decide({ ...base, now: at(23), status: { ...EMPTY_STATUS, state: 'pending', pendingSince: at(22, 50).getTime() } }).action).toBe('collect'); });
  it('expireStale records not-run and clears pending', () => {
    const s = expireStale(pend(61), at(12));
    expect(s).toMatchObject({ state: 'not-run', pendingSince: null, notRunStreak: 1 });
  });
  it('submitted marks pending with the time', () => { expect(submitted(EMPTY_STATUS, 'ccc', at(9))).toMatchObject({ state: 'pending', sha: 'ccc', pendingSince: at(9).getTime() }); });
});

describe('finish', () => {
  it('green sets lastGreenSha', () => { expect(finish(EMPTY_STATUS, { now: at(9), sha: 's1', rc: 0 })).toMatchObject({ state: 'pass', lastGreenSha: 's1' }); });
  it('red keeps lastGreenSha and records firstRedSha', () => {
    const g = finish(EMPTY_STATUS, { now: at(9), sha: 's1', rc: 0 });
    const r = finish(g, { now: at(10), sha: 's2', rc: 1, failed: ['a.test.ts'] });
    expect(r).toMatchObject({ state: 'red', lastGreenSha: 's1', firstRedSha: 's2', redSince: at(10).getTime() });
    const r2 = finish(r, { now: at(10, 30), sha: 's3', rc: 1, failed: ['a.test.ts'] });
    expect(r2).toMatchObject({ firstRedSha: 's2', lastGreenSha: 's1' });
  });
  it('red to green updates lastGreenSha and clears red/freeze', () => {
    const r = finish(EMPTY_STATUS, { now: at(9), sha: 's2', rc: 1, failed: ['a', 'b', 'c'] });
    expect(r.freeze.on).toBe(true);
    const g = finish(r, { now: at(9, 40), sha: 's3', rc: 0 });
    expect(g).toMatchObject({ state: 'pass', lastGreenSha: 's3', firstRedSha: null, redSince: null, failed: [], freeze: { on: false } });
  });
  it('freeze at >= 3 failing files, not at 2', () => {
    expect(finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a', 'b'] }).freeze.on).toBe(false);
    expect(finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a', 'b', 'c'] }).freeze.on).toBe(true);
  });
  it('freeze when red > 90 min (not at exactly 90)', () => {
    const r = finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a'] });
    expect(finish(r, { now: at(10, 30), sha: 't', rc: 1, failed: ['a'] }).freeze.on).toBe(false);
    const f = finish(r, { now: at(10, 31), sha: 't', rc: 1, failed: ['a'] });
    expect(f.freeze).toMatchObject({ on: true, reason: (expect.stringContaining('90') as string) });
  });
  it('not-run (93/94/97/other) is never a verdict and counts a streak', () => {
    let s = finish(EMPTY_STATUS, { now: at(9), sha: 's1', rc: 0 });
    for (const [i, rc] of [94, 93, 97].entries()) {
      s = finish(s, { now: at(10 + i), sha: 's2', rc });
      expect(s).toMatchObject({ state: 'not-run', lastGreenSha: 's1', notRunStreak: i + 1 });
    }
    expect(needsReportLine(s)).toBe(true);
    expect(finish(s, { now: at(14), sha: 's2', rc: 0 }).notRunStreak).toBe(0);
  });
  it('streak below 3 has no report line; red resets the streak', () => {
    const s = finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 94 });
    expect(needsReportLine(s)).toBe(false);
    expect(finish(s, { now: at(10), sha: 's', rc: 1, failed: ['a'] }).notRunStreak).toBe(0);
  });
  it('red ages into a freeze through not-runs', () => {
    const r = finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a'] });
    expect(finish(r, { now: at(11), sha: 's', rc: 94 })).toMatchObject({ state: 'not-run', freeze: { on: true } });
  });
});

describe('appendHistory', () => {
  it('caps at 200 keeping the newest', () => {
    let h: number[] = [];
    for (let i = 0; i < HISTORY_CAP + 5; i++) h = appendHistory(h, i);
    expect(h).toHaveLength(HISTORY_CAP);
    expect(h[h.length - 1]).toBe(HISTORY_CAP + 4);
    expect(h[0]).toBe(5);
  });
});

describe('tickStale', () => {
  const iso = (d: Date) => d.toISOString();
  it('reports a status pending 37 h as stale', () => {
    const now = at(12);
    const st = { ...EMPTY_STATUS, state: 'pending' as const, pendingSince: now.getTime() - 37 * 3_600_000, updatedAt: iso(now) };
    expect(tickStale(now, st)).toMatch(/^STALE: /);
  });
  it('reports no tick for N min after 2x30 min outside the window', () => {
    expect(tickStale(at(12), { ...EMPTY_STATUS, updatedAt: iso(at(10, 50)) })).toBe('STALE: no tick for 70 min');
    expect(tickStale(at(12), { ...EMPTY_STATUS, updatedAt: iso(at(11, 30)) })).toBeNull();
  });
  it('never alarms inside the nightly window', () => {
    const old = { ...EMPTY_STATUS, state: 'pending' as const, pendingSince: 0, updatedAt: iso(at(1)) };
    expect(tickStale(at(3), old)).toBeNull();
  });
});
