import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Tests must not use os.tmpdir() (repo rule: no /tmp); fixtures go under the gitignored .scratch/. */
const LEGACY_TMPDIR_USERS = [
  'gate.test.ts',
  'merge-queue-no-laptop-gates.test.ts',
  'merge-queue-optimistic.test.ts',
  'merge-queue-lock.test.ts',
];

describe('tests/repo tmpdir ban', () => {
  it('only allowlisted legacy files call tmpdir()', () => {
    const dir = join(process.cwd(), 'tests/repo');
    const bad = readdirSync(dir)
      .filter((n) => n.endsWith('.ts') && n !== 'no-tmpdir-in-tests.test.ts' && !LEGACY_TMPDIR_USERS.includes(n))
      .filter((n) => /\btmpdir\s*\(/.test(readFileSync(join(dir, n), 'utf8')));
    expect(bad, 'use mkdtempSync(join(resolve(".scratch"), ...)) instead of os.tmpdir()').toEqual([]);
  });
});
