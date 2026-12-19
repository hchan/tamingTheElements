import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/TESTING.md claims that no other test pins (text checks only).
const testing = readFileSync(resolve(root, 'docs/TESTING.md'), 'utf8');

it('the pre-merge set does not include the e2e run (it is the nightly safety net)', () => {
  const line = testing.split('\n').find((l) => l.startsWith('`pnpm lint && pnpm typecheck'));
  expect(line, 'pre-merge command line').toBeDefined();
  expect(line).toContain('pnpm build`.');
  expect(line).not.toContain('pnpm e2e');
  expect(testing).not.toContain('before pushing (it routes to the GPU PC');
});

it('exit 96 is documented as a frames stall everywhere it is named', () => {
  expect(testing).not.toMatch(/96 PC refused the job,/);
  expect(testing).toContain('96 frames stall');
  const result = readFileSync(resolve(root, 'tools/ci/e2e-result.ts'), 'utf8');
  expect(result).toMatch(/96: \{ name: 'frames-stall'/);
});

it('the cadence anchor TESTING.md links exists in OPTIMISTIC-CI.md', () => {
  expect(testing).toContain('OPTIMISTIC-CI.md#cadence');
  expect(readFileSync(resolve(root, 'docs/OPTIMISTIC-CI.md'), 'utf8')).toMatch(/^## Cadence \(canonical\)$/m);
});

it('the router exit codes TESTING.md names appear in e2e-route.ts', () => {
  const route = readFileSync(resolve(root, 'tools/ci/e2e-route.ts'), 'utf8');
  for (const c of ['89', '94', '95', '96', '97']) expect(route, c).toContain(c);
  expect(testing).toContain('exits 89/94/95/96');
});
