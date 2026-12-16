import { describe, expect, it } from 'vitest';
import { ffSet } from './ff-list';

describe('ffSet', () => {
  it('is just the empty-string entry without ff', () => {
    expect(ffSet('').has('play')).toBe(false);
    expect(ffSet('?seed=3').has('seed')).toBe(false);
  });
  it('handles an empty value', () => {
    expect(ffSet('?ff=').has('play')).toBe(false);
  });
  it('trims spaces around names', () => {
    const s = ffSet('?ff=play%20,%20arcade');
    expect(s.has('play')).toBe(true);
    expect(s.has('arcade')).toBe(true);
  });
  it('collapses duplicates', () => {
    expect([...ffSet('?ff=a,a,b')].filter((x) => x === 'a')).toHaveLength(1);
  });
});
