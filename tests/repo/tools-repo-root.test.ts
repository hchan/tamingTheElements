import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../../tools/repo-root';

describe('tools/repo-root', () => {
  it('is the directory holding package.json', () => {
    expect(existsSync(resolve(repoRoot, 'package.json'))).toBe(true);
    expect(existsSync(resolve(repoRoot, 'tools/repo-root.ts'))).toBe(true);
  });
});
