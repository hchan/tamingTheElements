import { describe, expect, it } from 'vitest';
import { unreadableLine } from '../../tools/ci/nightly-diagnose';

describe('nightly-diagnose unreadableLine', () => {
  it('prints the exact RED status unreadable line', () => {
    expect(unreadableLine({ file: 's.json', error: 'Unexpected token' })).toBe('RED nightly:diagnose: status unreadable s.json: Unexpected token');
  });
  it('collapses runs of whitespace and newlines in the error to single spaces', () => {
    expect(unreadableLine({ file: 's.json', error: 'a\n  b\tc' })).toBe('RED nightly:diagnose: status unreadable s.json: a b c');
  });
  it('an empty error leaves the trailing colon and space', () => {
    expect(unreadableLine({ file: 's.json', error: '' })).toBe('RED nightly:diagnose: status unreadable s.json: ');
  });
});
