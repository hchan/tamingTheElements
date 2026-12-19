import { describe, expect, it } from 'vitest';
import { ideaKeys, parallelCap, parallelCapLine } from '../../tools/ci/pool-parallel-cap';

const idea = (slug: string, text: string) => ({ slug, text });

describe('pool-parallel-cap (audit 1218v)', () => {
  it('ideaKeys and the line format', () => {
    expect(ideaKeys('touch b.ts and a.ts\nsim: yes', ['a.ts', 'b.ts', 'c.ts'])).toEqual(['a.ts', 'b.ts', 'sim']);
    expect(ideaKeys('nothing', ['a.ts'])).toEqual([]);
    expect(parallelCapLine(7)).toBe('parallel cap: 7');
  });
  it('groups: empty, independent, shared file, sim, transitive', () => {
    expect(parallelCap([], ['a.ts'])).toBe(0);
    expect(parallelCap([idea('x', 'a'), idea('y', 'b'), idea('z', 'c')], ['a.ts'])).toBe(3);
    expect(parallelCap([idea('x', 'a.ts'), idea('y', 'a.ts'), idea('z', 'b.ts')], ['a.ts', 'b.ts'])).toBe(2);
    expect(parallelCap([idea('x', 'sim: yes'), idea('y', 'sim: yes'), idea('z', 'sim: no')], [])).toBe(2);
    expect(parallelCap([idea('x', 'a.ts'), idea('y', 'a.ts b.ts'), idea('z', 'b.ts'), idea('w', 'c.ts')], ['a.ts', 'b.ts', 'c.ts'])).toBe(2);
    expect(parallelCap([idea('x', 'a.ts'), idea('y', 'b.ts'), idea('z', 'a.ts b.ts')], ['a.ts', 'b.ts'])).toBe(1);
  });
});
