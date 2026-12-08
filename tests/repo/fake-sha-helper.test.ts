import { describe, expect, it } from 'vitest';
import { fakeSha } from './helpers/fake-sha';

describe('fakeSha', () => {
  it('repeats the character 40 times', () => {
    expect(fakeSha('a')).toBe('a'.repeat(40));
    expect(fakeSha('c')).toHaveLength(40);
  });
});
