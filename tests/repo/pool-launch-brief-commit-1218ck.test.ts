import { describe, expect, it } from 'vitest';
import { briefSkeleton } from '../../tools/ci/pool-launch';
import { parseArgs } from '../../tools/ci/pool-check';

const LINE = 'After each test file goes green, make a local `git commit`';

describe('pool-launch brief: commit after each green file (1218ck)', () => {
  const p = parseArgs(['my-slug', '--files', 'a.ts', '--sim', 'no']);
  if (!p) throw new Error('parse');
  it('default branch carries the commit line once', () => {
    const t = briefSkeleton(p, '/w/my-slug');
    expect(t.split(LINE).length - 1).toBe(1);
    expect(t).toContain('so pruning or a crash does not lose finished work');
  });
  it('noLaptopGates branch carries the commit line once', () => {
    const t = briefSkeleton(p, '/w/my-slug', true);
    expect(t).toContain('check:pc');
    expect(t.split(LINE).length - 1).toBe(1);
  });
});
