import { describe, expect, it } from 'vitest';
import { guardsForFiles, mentionsPath } from '../../tools/ci/guards-for-files';

const tests = {
  'tests/repo/a.test.ts': "readFileSync(resolve(root, 'src/game/app/arcade-versus.ts'), 'utf8')",
  'tests/repo/b.test.ts': "readFileSync(join(dir, 'main.css'))",
  'tests/repo/c.test.ts': 'nothing here',
};

describe('guardsForFiles', () => {
  it('returns the guard that reads a changed path', () => {
    expect(guardsForFiles(['src/game/app/arcade-versus.ts'], tests)).toEqual(['tests/repo/a.test.ts']);
  });
  it('matches a basename in a path-like literal', () => {
    expect(guardsForFiles(['src/ui/main.css'], tests)).toEqual(['tests/repo/b.test.ts']);
  });
  it('returns none for an unread path', () => {
    expect(guardsForFiles(['src/game/other.ts'], tests)).toEqual([]);
  });
  it('does not match a bare word', () => {
    expect(mentionsPath('the main.cssx file', 'src/main.css')).toBe(false);
  });
});
