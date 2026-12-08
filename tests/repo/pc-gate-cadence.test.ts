import { describe, expect, it } from 'vitest';
import { EMPTY_STATUS, GATE_MIN_GAP_MS, decide, finish, submitted, type PcGateStatus } from '../../tools/ci/pc-gate-logic';

const at = (h: number, m: number): Date => new Date(2026, 10, 30, h, m);
const input = (now: Date, status: PcGateStatus, mainSha = 'new') => ({ now, mainSha, status, nightly: 'idle' as const, optIn: true });
/** A gate submitted at 12:00 on sha 'old' that passed. */
const passed = (): PcGateStatus => finish(submitted(EMPTY_STATUS, 'old', at(12, 0)), { now: at(12, 10), sha: 'old', rc: 0 });

describe('gate:commit hourly cadence', () => {
  it('minimum gap is 30 min (pinned 60 min rolling gap before the clock-hour rule)', () => {
    expect(GATE_MIN_GAP_MS).toBe(30 * 60_000);
  });
  it('submitted stamps lastSubmitAt', () => {
    expect(passed().lastSubmitAt).toBe(at(12, 0).getTime());
  });
  it('skips a new main sha 20 min after a pass', () => {
    expect(decide(input(at(12, 20), passed())).action).toBe('skip');
  });
  it('runs a new main sha once 60 min have passed', () => {
    expect(decide(input(at(13, 0), passed())).action).toBe('run');
  });
  it('still skips an unchanged sha after the gap', () => {
    expect(decide(input(at(14, 0), passed(), 'old')).action).toBe('skip');
  });
  it('red, not-run and unreachable bypass the gap', () => {
    const red = finish(submitted(EMPTY_STATUS, 'old', at(12, 0)), { now: at(12, 5), sha: 'old', rc: 1, failed: ['lint'] });
    expect(decide(input(at(12, 10), red)).action).toBe('run');
    expect(decide(input(at(12, 10), { ...passed(), state: 'not-run' })).action).toBe('run');
    expect(decide(input(at(12, 10), { ...passed(), state: 'unreachable' })).action).toBe('run');
  });
  const passAt = (h: number, m: number): PcGateStatus => finish(submitted(EMPTY_STATUS, 'old', at(h, m)), { now: at(h, m + 5), sha: 'old', rc: 0 });
  it('pass submitted 09:27: new sha allowed at 10:00, not at 09:55', () => {
    expect(decide(input(at(9, 55), passAt(9, 27))).action).toBe('skip');
    expect(decide(input(at(10, 0), passAt(9, 27))).action).toBe('run');
  });
  it('pass submitted 10:50: not at 11:05, yes at 11:20', () => {
    expect(decide(input(at(11, 5), passAt(10, 50))).action).toBe('skip');
    expect(decide(input(at(11, 20), passAt(10, 50))).action).toBe('run');
  });
  it('missed hours 07 and 08: exactly one submit at 09:05, none again that hour', () => {
    const s = passAt(6, 40);
    expect(decide(input(at(9, 5), s)).action).toBe('run');
    const after = submitted(s, 'new', at(9, 5));
    const done = finish(after, { now: at(9, 15), sha: 'new', rc: 0 });
    expect(decide(input(at(9, 40), done, 'newer')).action).toBe('skip');
  });
  it('a 22:25 submit is still collected after 22:30', () => {
    const p = submitted(EMPTY_STATUS, 'main', at(22, 25));
    expect(decide(input(at(22, 35), p, 'main')).action).toBe('collect');
  });
});
