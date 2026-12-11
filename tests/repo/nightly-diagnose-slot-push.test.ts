import { describe, expect, it } from 'vitest';
import { runSlotAndPush } from '../../tools/ci/nightly-diagnose-slot';

describe('05:00 slot always attempts the 05 push after the fix loop', () => {
  const run = async (diagnose: number, pushSlot: (s: '05') => Promise<number>) => {
    const calls: string[] = [];
    const lines: string[] = [];
    const code = await runSlotAndPush({
      now: () => new Date('2026-12-01T05:00:00.000Z'),
      diagnose: () => diagnose,
      fix: () => (calls.push('fix'), 1),
      readFix: () => undefined,
      notify: (l) => lines.push(l),
      mark: () => undefined,
      alarm: () => undefined,
      fixLog: '/log',
      pushSlot: async (s) => (calls.push(`push${s}`), pushSlot(s)),
    });
    return { calls, lines, code };
  };
  it('exit 0: no fix, push attempted', async () => {
    const r = await run(0, () => Promise.resolve(0));
    expect(r.calls).toEqual(['push05']);
    expect(r.code).toBe(0);
  });
  it.each([20, 21])('exit %i: push after the fix loop', async (d) => {
    const r = await run(d, () => Promise.resolve(0));
    expect(r.calls).toEqual(['fix', 'push05']);
  });
  it('exit 22: state unknown, no push', async () => {
    const r = await run(22, () => Promise.resolve(0));
    expect(r.calls).toEqual([]);
    expect(r.code).toBe(22);
  });
  it('a thrown pushSlot is reported and does not change the exit code', async () => {
    const r = await run(20, () => {
      return Promise.reject(new Error('boom'));
    });
    expect(r.code).toBe(1);
    expect(r.lines.some((l) => l.includes('PUSH ATTEMPT FAILED') && l.includes('boom'))).toBe(true);
  });
});
