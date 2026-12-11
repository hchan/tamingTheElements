import { describe, expect, it } from 'vitest';
import { parseArgs, UsageError } from '../../tools/ci/gate-pure';

describe('gate parseArgs numeric flags are strict', () => {
  for (const flag of ['--budget', '--max-tests']) {
    for (const bad of ['0x10', '1e3', '1.5', '0', '-3', '', ' 5', '9007199254740993', 'abc']) {
      it(`${flag} ${JSON.stringify(bad)} throws a UsageError naming the flag`, () => {
        let err: unknown;
        try {
          parseArgs(['push', flag, bad]);
        } catch (e) {
          err = e;
        }
        expect(err).toBeInstanceOf(UsageError);
        expect((err as Error).message).toContain(flag);
      });
    }
    it(`${flag} with no value throws`, () => {
      expect(() => parseArgs(['push', flag])).toThrow(UsageError);
    });
  }
  it('plain digits parse', () => {
    const a = parseArgs(['push', '--budget', '600', '--max-tests', '40']);
    expect(a.budget).toBe(600);
    expect(a.maxTests).toBe(40);
  });
});
