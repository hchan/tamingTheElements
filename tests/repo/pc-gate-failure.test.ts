import { describe, expect, it } from 'vitest';
import { FAILURE_DETAIL_MAX, logTail, parseFailureDetail } from '../../tools/ci/pc-gate-failure';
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
