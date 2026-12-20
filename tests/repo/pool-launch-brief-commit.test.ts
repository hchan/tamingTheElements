import { describe, expect, it } from 'vitest';
import { briefSkeleton } from '../../tools/ci/pool-launch';

const parsed = {
  brief: { slug: 'demo-slug', files: ['a.ts'], shared: [], sim: false },
  simNo: true,
} as unknown as Parameters<typeof briefSkeleton>[0];

describe('briefSkeleton commit-early instruction', () => {
  for (const noLaptopGates of [false, true]) {
    it(`tells builders to commit after each green test file (noLaptopGates=${String(noLaptopGates)})`, () => {
      const out = briefSkeleton(parsed, '/wt/demo-slug', noLaptopGates);
      expect(out).toContain('make a local commit in your worktree after each green test file');
      expect(out).toContain('not only at the end');
    });
  }
});
