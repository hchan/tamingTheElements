import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

/** A slug lives in one folder: a brainstorm stub whose slug is already in ideas/done wastes a builder launch (pool:check --next skips it, but the stub is noise). */
const dir = resolve(import.meta.dirname, '../../ideas');

it('no ideas/brainstorm file shares its slug with an ideas/done file', () => {
  // Guard: an empty ideas/done scan (moved path) must not pass.
  expect(readdirSync(resolve(dir, 'done')).filter((f) => f.endsWith('.md')).length).toBeGreaterThan(0);
  const twins = readdirSync(resolve(dir, 'brainstorm'))
    .filter((f) => f.endsWith('.md') && existsSync(resolve(dir, 'done', f)))
    .sort();
  expect(twins, `delete these brainstorm stubs (already done): ${twins.join(', ')}`).toEqual([]);
});
