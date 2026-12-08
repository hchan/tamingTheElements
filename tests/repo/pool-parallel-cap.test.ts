import { describe, expect, it } from 'vitest';
import { parallelCap, parallelCapLine } from '../../tools/ci/pool-parallel-cap';

const SHARED = ['docs/REPO-MAP.md', 'package.json'];
const idea = (slug: string, text: string): { slug: string; text: string } => ({ slug, text });

describe('pool:check --next parallel cap', () => {
  it('is 0 with no ideas', () => { expect(parallelCap([], SHARED)).toBe(0); });
  it('counts independent ideas separately', () => {
    expect(parallelCap([idea('a', 'x'), idea('b', 'y'), idea('c', 'z')], SHARED)).toBe(3);
  });
  it('groups ideas that name the same shared file, transitively', () => {
    const ideas = [idea('a', 'edit docs/REPO-MAP.md'), idea('b', 'edit docs/REPO-MAP.md and package.json'), idea('c', 'package.json'), idea('d', 'free')];
    expect(parallelCap(ideas, SHARED)).toBe(2);
  });
  it('groups sim briefs into one slot', () => {
    expect(parallelCap([idea('a', '---\nsim: yes\n---'), idea('b', '---\nsim: yes\n---'), idea('c', '---\nsim: no\n---')], SHARED)).toBe(2);
  });
  it('formats the line', () => { expect(parallelCapLine(3)).toBe('parallel cap: 3'); });
});
