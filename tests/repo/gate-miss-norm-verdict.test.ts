import { describe, expect, it } from 'vitest';
import { normVerdict } from '../../tools/ci/gate-miss';

describe('normVerdict', () => {
  it("maps the ledger's 'ok' to slo-logic's 'pass'", () => {
    expect(normVerdict('ok')).toBe('pass');
  });

  it.each(['pass', 'red', 'fail', 'stalled', ''])('returns %j unchanged', (v) => {
    expect(normVerdict(v)).toBe(v);
  });

  it('is case-sensitive and exact: OK, Ok and " ok" are unchanged', () => {
    expect(normVerdict('OK')).toBe('OK');
    expect(normVerdict('Ok')).toBe('Ok');
    expect(normVerdict(' ok')).toBe(' ok');
  });
});
