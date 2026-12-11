import { describe, expect, it } from 'vitest';
import { decide, EMPTY_STATUS, GATE_MIN_GAP_MS, type PcGateStatus } from '../../tools/ci/pc-gate-logic';

const now = new Date(2026, 10, 30, 12, 0, 0);
const base = (o: Partial<PcGateStatus>): PcGateStatus => ({ ...EMPTY_STATUS, ...o });
const redStatus = base({ sha: 'red1', state: 'red', firstRedSha: 'red1', redSince: now.getTime() - 600_000, lastSubmitAt: now.getTime() - 5 * 60_000, freeze: { on: true, reason: 'red on main' } });

describe('pc gate re-gate after a fix (open red, main moved)', () => {
  it('runs now at high priority, 5 min after the last submit', () => {
    const d = decide({ now, mainSha: 'fix2', status: redStatus, nightly: 'idle', optIn: true });
    expect(d).toMatchObject({ action: 'run', priority: 'high' });
  });
  it('re-gates after a not-run that kept the red', () => {
    const d = decide({ now, mainSha: 'fix2', status: { ...redStatus, state: 'not-run' }, nightly: 'idle', optIn: true });
    expect(d).toMatchObject({ action: 'run', priority: 'high' });
  });
  it('is once per new main sha: the same sha is skipped', () => {
    const d = decide({ now, mainSha: 'red1', status: redStatus, nightly: 'idle', optIn: true });
    expect(d.action).toBe('skip');
  });
  it('still respects the nightly window and a pending job', () => {
    expect(decide({ now: new Date(2026, 10, 30, 23, 0, 0), mainSha: 'fix2', status: redStatus, nightly: 'idle', optIn: true }).action).toBe('skip');
    expect(decide({ now, mainSha: 'fix2', status: { ...redStatus, state: 'pending', pendingSince: now.getTime() - 1000 }, nightly: 'pending', optIn: true }).action).toBe('collect');
  });
  it('inside the window: re-gates an open red only late and with the nightly idle', () => {
    const at = (h: number): Date => new Date(2026, 10, 30, h, 0, 0);
    expect(decide({ now: at(3), mainSha: 'fix2', status: redStatus, nightly: 'idle', optIn: true })).toMatchObject({ action: 'run', priority: 'high' });
    expect(decide({ now: at(3), mainSha: 'fix2', status: redStatus, nightly: 'pending', optIn: true }).action).toBe('skip');
    expect(decide({ now: at(3), mainSha: 'red1', status: redStatus, nightly: 'idle', optIn: true }).action).toBe('skip');
    expect(decide({ now: at(23), mainSha: 'fix2', status: redStatus, nightly: 'idle', optIn: true }).action).toBe('skip');
    const pass = base({ sha: 'g1', state: 'pass', lastGreenSha: 'g1' });
    expect(decide({ now: at(3), mainSha: 'g2', status: pass, nightly: 'idle', optIn: true }).action).toBe('skip');
  });
  it('no open red keeps the gap and normal priority', () => {
    const pass = base({ sha: 'g1', state: 'pass', lastGreenSha: 'g1', lastSubmitAt: now.getTime() - 5 * 60_000 });
    expect(decide({ now, mainSha: 'g2', status: pass, nightly: 'idle', optIn: true }).action).toBe('skip');
    const d = decide({ now, mainSha: 'g2', status: { ...pass, lastSubmitAt: now.getTime() - GATE_MIN_GAP_MS - 1 }, nightly: 'idle', optIn: true });
    expect(d.action).toBe('run');
    expect((d as { priority?: string }).priority).toBeUndefined();
  });
});
