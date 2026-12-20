import { describe, expect, it } from 'vitest';
import { staleBaseLine } from '../../tools/ci/check-builder';

describe('check:builder stale base', () => {
  it('refuses with one line naming git merge main when behind main', () => {
    const line = staleBaseLine(3);
    expect(line).toContain('git merge main');
    expect(line).not.toContain('\n');
  });
  it('passes when level with main or when the opt-out is set', () => {
    expect(staleBaseLine(0)).toBeUndefined();
    expect(staleBaseLine(3, true)).toBeUndefined();
  });
});
