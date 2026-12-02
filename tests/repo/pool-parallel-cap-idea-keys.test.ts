import { describe, expect, it } from 'vitest';
import { ideaKeys } from '../../tools/ci/pool-parallel-cap';

const SHARED = ['docs/REPO-MAP.md', 'package.json'];

describe('pool-parallel-cap ideaKeys', () => {
  it('returns a shared file named in the text', () => {
    expect(ideaKeys('files: docs/REPO-MAP.md', SHARED)).toEqual(['docs/REPO-MAP.md']);
  });
  it('adds sim for a sim: yes brief', () => {
    expect(ideaKeys('---\nsim: yes\n---\nbody', SHARED)).toEqual(['sim']);
  });
  it('returns the file first, then sim', () => {
    expect(ideaKeys('sim: yes\ntouches package.json', SHARED)).toEqual(['package.json', 'sim']);
  });
  it('returns [] when neither applies', () => {
    expect(ideaKeys('just prose', SHARED)).toEqual([]);
  });
  it('omits a shared file that is not mentioned', () => {
    expect(ideaKeys('touches package.json', SHARED)).not.toContain('docs/REPO-MAP.md');
  });
});
