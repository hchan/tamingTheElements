import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { repoRedLine } from '../../tools/ci/mq-repo-red-note';

describe('merge:queue emits a one-line greppable reds summary on rc 21', () => {
  it('joins every red name with "; " after the fixed prefix', () => {
    expect(repoRedLine(['a.test.ts > one', 'b.test.ts  >\ttwo'])).toBe('merge:queue: reds: a.test.ts > one; b.test.ts > two');
  });
  it('merge-queue.ts prints it on the revert path', () => {
    expect(readFileSync('tools/ci/merge-queue.ts', 'utf8')).toContain('console.error(repoRedLine(repoRed.fresh)); return EXIT_NEW_REPO_RED;');
  });
});
