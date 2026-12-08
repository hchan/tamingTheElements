import { describe, expect, it } from 'vitest';
import { pushArgsFor } from '../../tools/ci/push-args';

describe('pushArgsFor', () => {
  it.each([['a'.repeat(40)], ['0123456789abcdef'.repeat(4)]])('accepts a full hex sha (%s)', (sha) => {
    expect(pushArgsFor(sha)).toEqual(['push', 'origin', `${sha}:main`]);
  });

  const bad: ReadonlyArray<readonly [string, string]> = [
    ['uppercase', 'A'.repeat(40)],
    ['short', 'abc1234'],
    ['empty', ''],
    ['HEAD', 'HEAD'],
    ['main', 'main'],
    [':main', ':main'],
    ['trailing newline', `${'a'.repeat(40)}\n`],
  ];
  it.each(bad)('refuses %s', (_name, sha) => {
    expect(() => pushArgsFor(sha)).toThrow(/not 40 or 64 hex/);
  });
});
