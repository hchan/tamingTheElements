import { describe, expect, it } from 'vitest';
import { compareAxeModerate } from '../e2e/helpers/axe-ratchet';

describe('compareAxeModerate', () => {
  const base = { menu: 2 };
  it('fails when a count goes up', () => {
    expect(compareAxeModerate(base, 'menu', 3).failures).toHaveLength(1);
  });
  it('passes when equal', () => {
    expect(compareAxeModerate(base, 'menu', 2)).toEqual({ failures: [], hints: [] });
  });
  it('passes and hints to lower the fixture when lower', () => {
    const r = compareAxeModerate(base, 'menu', 1);
    expect(r.failures).toEqual([]);
    expect(r.hints[0]).toContain('lower');
  });
  it('hints (no failure) for an unrecorded screen', () => {
    const r = compareAxeModerate(base, 'new', 4);
    expect(r.failures).toEqual([]);
    expect(r.hints[0]).toContain('no baseline');
  });
});
