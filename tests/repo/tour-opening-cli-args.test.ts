import { describe, expect, it } from 'vitest';
import { parseTourOpeningArgs } from '../../tools/sim/tour-opening-args';

const argv = (...a: string[]): string[] => ['node', 'cli.ts', ...a];

describe('parseTourOpeningArgs', () => {
  it('keeps defaults', () => {
    expect(parseTourOpeningArgs(argv())).toEqual({ n: 12, secs: 6 });
  });
  it('accepts digit-only positive integers', () => {
    expect(parseTourOpeningArgs(argv('3', '10'))).toEqual({ n: 3, secs: 10 });
  });
  it.each(['abc', '1e2', ' 5', '3.5', '0', '-2', '', '0x10', '+4'])('rejects seeds %j', (bad) => {
    expect(() => parseTourOpeningArgs(argv(bad))).toThrow(/seeds/);
  });
  it.each(['abc', '1e2', ' 5', '3.5', '0', '-2', ''])('rejects seconds %j', (bad) => {
    expect(() => parseTourOpeningArgs(argv('4', bad))).toThrow(/seconds/);
  });
  it.each([['9'], ['--json']])('rejects extra argument %j', (extra) => {
    expect(() => parseTourOpeningArgs(argv('12', '6', extra))).toThrow(/usage:/);
  });
});
