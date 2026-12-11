import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

it('repoRoot resolves to the repository root', () => {
  expect(repoRoot).toBe(resolve(import.meta.dirname, '../..'));
  expect(existsSync(resolve(repoRoot, 'package.json'))).toBe(true);
});
