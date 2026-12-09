import { describe, expect, it } from 'vitest';
import { busyGuardCause, FAILURE_DETAIL_MAX, logTail, parseFailureDetail } from '../../tools/ci/pc-gate-failure';
import * as logic from '../../tools/ci/pc-gate-logic';

const redact = (s: string): string => s.replace(/secret-\w+/g, '<redacted>');

describe('pc-gate-failure (split out of pc-gate-logic)', () => {
  it('strips ANSI colour codes', () => {
    const log = '\u001b[31m FAIL \u001b[39m tests/a.test.ts\n';
    expect(parseFailureDetail('\u001b[31mFAIL\u001b[0m tests/a.test.ts', redact)).toEqual(['FAIL tests/a.test.ts']);
    expect(logTail(log, redact)).toEqual([' FAIL  tests/a.test.ts']);
  });

  it('applies the redaction function to detail and tail', () => {
    expect(parseFailureDetail('FAIL tests/secret-abc.test.ts', redact)).toEqual(['FAIL tests/<redacted>.test.ts']);
    expect(logTail('token secret-xyz', redact)).toEqual(['token <redacted>']);
  });

  it('caps detail at max and keeps the default cap', () => {
    const log = Array.from({ length: 30 }, (_, i) => `FAIL tests/f${String(i)}.test.ts`).join('\n');
    expect(parseFailureDetail(log, redact)).toHaveLength(FAILURE_DETAIL_MAX);
    expect(parseFailureDetail(log, redact, 3)).toHaveLength(3);
  });

  it('picks up a tsc error and a vitest FAIL line', () => {
    const log = ['noise', "src/x.ts(1,1): error TS2322: Type 'a' is not assignable", ' FAIL  tests/b.test.ts > suite > case'].join('\n');
    const out = parseFailureDetail(log, redact);
    expect(out).toHaveLength(2);
    expect(out[0]).toContain('error TS2322');
    expect(out[1]).toContain('FAIL  tests/b.test.ts');
  });

  it('is re-exported unchanged from pc-gate-logic', () => {
    expect(logic.parseFailureDetail).toBe(parseFailureDetail);
    expect(logic.FAILURE_DETAIL_MAX).toBe(FAILURE_DETAIL_MAX);
  });
});

describe('busyGuardCause', () => {
  const load = 'PC busy: load 12, MemAvailable 3000000 kB';
  const lock = 'PC busy: lock wait timed out';

  it('names the load/RAM reading and the wait for rc 95', () => {
    expect(busyGuardCause(`start\n${load}\njob end rc=95 after 840s\n`, 95)).toBe('never started: PC busy (load 12, MemAvailable 3000000 kB), gave up after 840 s; no stage ran');
  });

  it('names a lock wait timeout', () => {
    expect(busyGuardCause(`${lock}\njob end rc=95 after 5s`, 95)).toBe('never started: PC busy (lock wait timed out), gave up after 5 s; no stage ran');
  });

  it('omits the wait when there is no job end line', () => {
    expect(busyGuardCause(load, 95)).toBe('never started: PC busy (load 12, MemAvailable 3000000 kB), gave up; no stage ran');
  });

  it('is null for any rc other than 95', () => {
    for (const rc of [0, 1, 94, 96]) expect(busyGuardCause(`${load}\njob end rc=95 after 5s`, rc)).toBeNull();
  });

  it('is null for an empty log or one without the guard line', () => {
    expect(busyGuardCause('', 95)).toBeNull();
    expect(busyGuardCause('job end rc=95 after 5s\nsome other failure', 95)).toBeNull();
  });

  it('requires the guard line at line start and a known reading', () => {
    expect(busyGuardCause('x PC busy: lock wait timed out', 95)).toBeNull();
    expect(busyGuardCause('PC busy: something else', 95)).toBeNull();
  });

  it('strips ANSI colours before matching', () => {
    expect(busyGuardCause(`\u001b[31m${lock}\u001b[0m\njob end rc=95 after 7s`, 95)).toBe('never started: PC busy (lock wait timed out), gave up after 7 s; no stage ran');
  });
});
