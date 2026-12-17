import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRedSuffix, takeRepoRed, writeRepoRed } from '../../tools/ci/mq-repo-red-note';

describe('mq rc=21 names the new red test', () => {
  it('puts the first failing file and title plus a count in the suffix', () => {
    const s = repoRedSuffix(21, ['tests/repo/a.test.ts > moved idea is listed', 'tests/repo/b.test.ts > other']);
    expect(s).toBe(' red=tests/repo/a.test.ts > moved idea is listed (+1 more)');
  });
  it('adds nothing for other rcs or an empty list', () => {
    expect(repoRedSuffix(0, ['x'])).toBe('');
    expect(repoRedSuffix(21, [])).toBe('');
  });
  it('round-trips through the note file and clears it', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'mq-red-'));
    writeRepoRed(dir, ['f.test.ts > t']);
    expect(takeRepoRed(dir)).toEqual(['f.test.ts > t']);
    expect(takeRepoRed(dir)).toEqual([]);
  });
});
