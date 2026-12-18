import { describe, expect, it } from 'vitest';
import { decide, alarmDue, type DeadlineInput } from '../../tools/ci/push-deadline-logic';
import { tick, deadlineArgsError, type DeadlineDeps, type DeadlineState } from '../../tools/ci/push-deadline';

const base: DeadlineInput = { originAgeH: 25, mainAhead: true, fixLockLive: false, tickLeaseHeld: false, killSwitch: false, hourLocal: 12, explainS: [], haveCandidate: true };
const d = (o: Partial<DeadlineInput>) => decide({ ...base, ...o });

describe('push-deadline decide', () => {
  it('the alarm message floors the age and names the missing candidate', () => {
    expect(d({ originAgeH: 25.9, haveCandidate: false })).toEqual({ action: 'alarm', message: 'push-deadline RED: origin/main 25h old, no pushable evidence: no PC-green candidate on main ahead of origin/main' });
  });
  it('under 20 h by day without a candidate does nothing (nothing to re-verify)', () => {
    expect(d({ originAgeH: 5, haveCandidate: false })).toEqual({ action: 'nothing' });
  });
  it('under 20 h by day does not pre-run again once a re-verify ran this tick', () => {
    expect(d({ originAgeH: 5, explainS: ['x'], reverifyTriedThisTick: true })).toEqual({ action: 'nothing' });
  });
  it('the fix lock wins over a held lease, with its own reason', () => {
    expect(d({ fixLockLive: true, tickLeaseHeld: true })).toEqual({ action: 'skip', reason: 'nightly-fix lock is live: the fix loop holds the night' });
    expect(d({ tickLeaseHeld: true })).toEqual({ action: 'skip', reason: 'another push-deadline tick holds the lease' });
  });
  it('kill switch is off, before everything', () => { expect(d({ killSwitch: true, originAgeH: undefined })).toEqual({ action: 'off' }); });
  it('a live fix lock or a held lease skips', () => {
    expect(d({ fixLockLive: true }).action).toBe('skip');
    expect(d({ tickLeaseHeld: true }).action).toBe('skip');
  });
  it('unknown age is a RED alarm', () => { expect(d({ originAgeH: undefined })).toMatchObject({ action: 'alarm' }); });
  it('main not ahead is quiet, even when old', () => { expect(d({ mainAhead: false })).toEqual({ action: 'quiet' }); });
  it('under 20 h does nothing at night or with evidence', () => {
    expect(d({ originAgeH: 5, hourLocal: 3, explainS: ['x'] })).toEqual({ action: 'nothing' });
    expect(d({ originAgeH: 5 })).toEqual({ action: 'nothing' });
  });
  it('under 20 h by day without evidence pre-runs the re-verify once', () => {
    expect(d({ originAgeH: 5, explainS: ['no e2e-full'] })).toEqual({ action: 'reverify', deadline: false });
    expect(d({ originAgeH: 5, explainS: ['no e2e-full'], preRunDone: true })).toEqual({ action: 'nothing' });
    expect(d({ originAgeH: 5, hourLocal: 22.5, explainS: ['x'] })).toEqual({ action: 'nothing' });
  });
  it('20 h or more with evidence pushes', () => { expect(d({ originAgeH: 20 })).toEqual({ action: 'push' }); });
  it('20 h or more without evidence re-verifies with --deadline, then pushes or alarms', () => {
    expect(d({ explainS: ['r'] })).toEqual({ action: 'reverify', deadline: true });
    expect(d({ reverifyTriedThisTick: true })).toEqual({ action: 'push' });
    expect(d({ explainS: ['no e2e-full', 'no unit'], reverifyTriedThisTick: true })).toEqual({ action: 'alarm', message: 'push-deadline RED: origin/main 25h old, no pushable evidence: no e2e-full; no unit' });
  });
  it('20 h or more without a candidate alarms', () => { expect(d({ haveCandidate: false })).toMatchObject({ action: 'alarm' }); });
  it('alarm repeats at most hourly', () => {
    expect(alarmDue(undefined, 1)).toBe(true);
    expect(alarmDue(0, 59 * 60_000)).toBe(false);
    expect(alarmDue(0, 60 * 60_000)).toBe(true);
  });
});

function harness(o: { age?: number | undefined; explain?: string[][]; killSwitch?: boolean; fixLock?: boolean }) {
  const log: string[] = [];
  const alarms: string[] = [];
  let state: DeadlineState = {};
  let ex = 0;
  const seq = o.explain ?? [[]];
  const deps: DeadlineDeps = {
    push: { env: {}, repo: '/r', statusDir: '/s', now: () => new Date('2026-12-14T12:00:00'), out: (s) => void log.push(s.trim()), run: () => ({ code: 0, stdout: '', stderr: '' }) },
    alarm: (l) => void alarms.push(l), killSwitch: () => o.killSwitch ?? false, fixLockLive: () => o.fixLock ?? false,
    takeLease: () => true, releaseLease: () => void log.push('release'), readState: () => state, writeState: (s) => void (state = s),
    originAgeH: () => ('age' in o ? o.age : 25), mainAhead: () => true, candidate: () => 'abcdef0123', hourLocal: () => 12,
    explain: () => { const r = seq[Math.min(ex, seq.length - 1)] as string[]; ex++; return r; },
    reverify: (deadline) => { log.push(`reverify ${String(deadline)}`); return true; },
  };
  return { deps, log, alarms };
}

describe('push-deadline tick', () => {
  it('kill switch does nothing', () => {
    const h = harness({ killSwitch: true });
    tick(h.deps);
    expect(h.log.join('\n')).toContain('off');
    expect(h.alarms).toEqual([]);
  });
  it('fix lock skips without taking the lease or alarming', () => {
    const h = harness({ fixLock: true, age: 30 });
    tick(h.deps);
    expect(h.log.join('\n')).toContain('skip');
    expect(h.log).not.toContain('release');
    expect(h.alarms).toEqual([]);
  });
  it('unknown age alarms', () => {
    const h = harness({ age: undefined });
    tick(h.deps);
    expect(h.alarms[0]).toContain('push-deadline RED: origin/main age unknown');
  });
  it('20 h without evidence runs the deadline re-verify, then alarms when still insufficient', () => {
    const h = harness({ explain: [['no e2e-full']] });
    tick(h.deps);
    expect(h.log).toContain('reverify true');
    expect(h.alarms[0]).toContain('push-deadline RED: origin/main 25h old, no pushable evidence: no e2e-full');
    expect(h.log).toContain('release');
  });
});

describe('push-deadline deadlineArgsError', () => {
  it('allows exactly tick, with a leading bare -- dropped', () => {
    expect(deadlineArgsError(['tick'])).toBeUndefined();
    expect(deadlineArgsError(['--', 'tick'])).toBeUndefined();
  });
  it('refuses extra args, no args and other commands with the usage text', () => {
    const usage = 'usage: push-deadline.ts tick';
    expect(deadlineArgsError(['tick', '--dry-run'])).toContain(usage);
    expect(deadlineArgsError(['tick', '--help'])).toContain(usage);
    expect(deadlineArgsError([])).toContain(usage);
    expect(deadlineArgsError(['tock'])).toContain(usage);
  });
});
