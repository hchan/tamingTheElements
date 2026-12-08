import { describe, expect, it } from 'vitest';
import { runSlot } from '../../tools/ci/nightly-diagnose-slot';

describe('05:00 slot on a night with no full run', () => {
  const mk = (state: 'not-run' | 'pending' | 'red') => {
    const calls: string[] = [];
    const lines: string[] = [];
    const marks: Record<string, unknown>[] = [];
    const code = runSlot({
      now: () => new Date('2026-12-01T05:00:00.000Z'),
      diagnose: () => 20,
      fix: () => (calls.push('fix'), 1),
      readFix: () => undefined,
      readNightly: () => ({ state, reason: 'precheck failed at abc1234; not submitted', unrecorded: [] }),
      notify: (l) => lines.push(l),
      mark: (s) => marks.push(s),
      fixLog: '/log',
    });
    return { calls, lines, marks, code };
  };
  it.each(['not-run', 'pending'] as const)('%s: no fix call, one NO VERDICT line with the reason', (state) => {
    const r = mk(state);
    expect(r.calls).toEqual([]);
    expect(r.lines.filter((l) => l.includes('NO VERDICT'))).toHaveLength(1);
    expect(r.lines.at(-1)).toContain(`NO VERDICT nightly ${state}: precheck failed at abc1234; not submitted`);
    expect(r.marks[0]).toMatchObject({ state: 'no-verdict', resolved: false });
    expect(r.code).toBe(1);
  });
  it('a red night still runs the fix loop', () => {
    expect(mk('red').calls).toEqual(['fix']);
  });
});

describe('05:00 slot on diagnose exit codes 22 and 0', () => {
  const run = (diagnose: number) => {
    const calls: string[] = [];
    const alarms: string[] = [];
    const marks: Record<string, unknown>[] = [];
    const code = runSlot({
      now: () => new Date('2026-12-01T05:00:00.000Z'),
      diagnose: () => diagnose,
      fix: () => (calls.push('fix'), 1),
      readFix: () => undefined,
      notify: () => undefined,
      alarm: (l) => alarms.push(l),
      mark: (s) => marks.push(s),
      fixLog: '/log',
    });
    return { calls, alarms, marks, code };
  };
  it('22: NIGHT STATE UNKNOWN alarm, status names exit 22, fix not called', () => {
    const r = run(22);
    expect(r.alarms).toHaveLength(1);
    expect(r.alarms[0]).toContain('NIGHT STATE UNKNOWN');
    expect(r.marks[0]).toMatchObject({ diagnoseExit: 22, state: 'unknown', resolved: false });
    expect(r.calls).toEqual([]);
    expect(r.code).toBe(22);
  });
  it('0: no alarm, no mark, no fix', () => {
    const r = run(0);
    expect(r.alarms).toEqual([]);
    expect(r.marks).toEqual([]);
    expect(r.calls).toEqual([]);
  });
  it('20: fix called, no alarm', () => {
    const r = run(20);
    expect(r.calls).toEqual(['fix']);
    expect(r.alarms).toEqual([]);
  });
});
