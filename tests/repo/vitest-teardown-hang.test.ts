import { describe, expect, it } from 'vitest';
import { HANG_REASON, hangIdleSec, vitestHangVerdict } from '../../tools/ci/vitest-teardown-hang';

const PASS = ' \u001b[2m Test Files \u001b[22m \u001b[1m\u001b[32m12 passed\u001b[39m\u001b[22m\u001b[90m (12)\u001b[39m\n      Tests  340 passed (340)\n';
const FAIL = ' Test Files  1 failed | 11 passed (12)\n      Tests  2 failed | 338 passed (340)\n';

describe('vitestHangVerdict', () => {
  it('names a teardown hang when an all-passed summary was seen and output is idle', () => {
    const v = vitestHangVerdict(`ok\n${PASS}`, 130, 120);
    expect(v).toEqual({ kind: 'teardown-hang-pass', reason: HANG_REASON });
    expect(HANG_REASON).toBe('vitest teardown hang');
  });
  it('keeps waiting while the summary is fresh', () => {
    expect(vitestHangVerdict(PASS, 30, 120).kind).toBe('running');
  });
  it('never passes without a summary: idle stays a stall for the cap to decide', () => {
    const v = vitestHangVerdict(' ✓ tests/repo/a.test.ts (3)\n', 500, 120);
    expect(v.kind).toBe('stalled-no-summary');
  });
  it('a summary with failures is a failure, not a hang', () => {
    expect(vitestHangVerdict(FAIL, 500, 120).kind).toBe('fail');
  });
  it('an Errors block after a passed summary is a failure', () => {
    expect(vitestHangVerdict(`${PASS}\n Errors  1 error\n`, 500, 120).kind).toBe('fail');
  });
  it('a Tests line with failures vetoes a passed Test Files line', () => {
    expect(vitestHangVerdict(' Test Files  12 passed (12)\n      Tests  1 failed | 339 passed (340)\n', 500, 120).kind).toBe('fail');
  });
  it('parses the env idle threshold strictly', () => {
    expect(hangIdleSec('7')).toBe(7);
    expect(hangIdleSec('7x')).toBe(120);
    expect(hangIdleSec(undefined)).toBe(120);
  });
});
