import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';
import { walkFiles } from './helpers/walk-files';

describe('walkFiles', () => {
  it('returns [] for a missing directory (callers must assert non-empty)', () => {
    expect(walkFiles(join(root, 'no-such-dir-xyz'), '.ts')).toEqual([]);
  });
  it('finds files by extension in an existing directory', () => {
    expect(walkFiles(join(root, 'tests/repo/helpers'), '.ts').length).toBeGreaterThan(0);
  });
});
