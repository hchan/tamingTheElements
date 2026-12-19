import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/TESTING.md lists what tests/e2e/arcade-tag.spec.ts covers; the 3v3 test there must be named in the Arcade Versus row.
it('the TESTING.md Arcade Versus row mentions the 3v3 coverage', () => {
  const row = readFileSync(resolve(root, 'docs/TESTING.md'), 'utf8')
    .split('\n')
    .find((l) => l.startsWith('| Arcade Versus'));
  expect(row, 'Arcade Versus row').toBeDefined();
  expect(row).toContain('3v3');
});
