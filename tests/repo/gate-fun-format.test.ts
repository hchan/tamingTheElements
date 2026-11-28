import { describe, expect, it } from 'vitest';
import { formatGates, type GateResult } from '../../tools/ci/fun-gates';
import { runPassed, verdictLine } from '../../tools/ci/gate';

const r = (o: Partial<GateResult>): GateResult => ({ metric: 'm', min: 0, max: 1, value: 0.5, ok: true, ...o });

describe('verdictLine', () => {
  it('returns the last VERDICT line, trimmed', () => {
    expect(verdictLine('a\n  VERDICT: HOLD  \nnoise\nVERDICT: PUSH OK\n')).toBe('VERDICT: PUSH OK');
  });
  it('is undefined with no verdict', () => {
    expect(verdictLine('nothing\nhere')).toBeUndefined();
  });
  it('ignores VERDICT mid-line', () => {
    expect(verdictLine('see VERDICT: x')).toBeUndefined();
  });
});

describe('runPassed', () => {
  it('passes on exit 0 and on PUSH OK, fails on HOLD', () => {
    expect(runPassed(0, '')).toBe(true);
    expect(runPassed(1, 'VERDICT: PUSH OK (known)')).toBe(true);
    expect(runPassed(1, 'VERDICT: HOLD')).toBe(false);
  });
});

describe('formatGates', () => {
  it('prints a header and flags out-of-band rows', () => {
    const out = formatGates('team 1', [r({ metric: 'a', value: 0.12345 }), r({ metric: 'b', ok: false, value: 2, min: 0.1, max: 0.9 })]).split('\n');
    expect(out[0]).toBe('Fun gates, team 1:');
    expect(out[1]).toMatch(/^ {2}ok {2}a +0\.123 in \[0, 1\]$/);
    expect(out[2]).toMatch(/^ {2}OUT b +2 in \[0\.1, 0\.9\]$/);
  });
});
