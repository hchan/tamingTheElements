import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRedSuffix, takeRepoRed, writeRepoRed } from '../../tools/ci/mq-repo-red-note';

describe('mq rc=21 names the new red test', () => {
  it('puts the first 3 failing names and a count of the rest in the suffix', () => {
    expect(repoRedSuffix(21, ['a.test.ts > one', 'b.test.ts > two'])).toBe(' red=a.test.ts > one | b.test.ts > two');
    const s = repoRedSuffix(21, ['a.test.ts > one', 'b.test.ts > two', 'c.test.ts > three', 'd.test.ts > four', 'e.test.ts > five']);
    expect(s).toBe(' red=a.test.ts > one | b.test.ts > two | c.test.ts > three (+2 more)');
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
