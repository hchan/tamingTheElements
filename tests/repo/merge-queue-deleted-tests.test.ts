import { describe, expect, it } from 'vitest';
import { deletedTestsMessage, deleteCheckSubject } from '../../tools/ci/merge-queue-pure';

describe('merge:queue deleted-test guard', () => {
  it('refuses a deleted test file when the tip subject does not say why', () => {
    expect(deletedTestsMessage('b', ['tests/repo/a.test.ts'], 'Tidy things')).toContain('tests/repo/a.test.ts');
    expect(deletedTestsMessage('b', ['tests/e2e/x.spec.ts'], 'Fix flake')).toContain('tests/e2e/x.spec.ts');
  });
  it('allows it when the subject says split, delete, remove, drop or move', () => {
    for (const s of ['Split big test', 'Delete dead test', 'Remove obsolete spec', 'Drop old test', 'Move test']) {
      expect(deletedTestsMessage('b', ['a.test.ts'], s)).toBeUndefined();
    }
  });
  it('ignores deleted non-test files', () => {
    expect(deletedTestsMessage('b', ['src/a.ts', 'docs/x.md'], 'Tidy')).toBeUndefined();
  });
});

describe('deleteCheckSubject (a merge-of-main tip does not hide the Drop commit)', () => {
  it('reads the newest own commit when the tip merges main', () => {
    const own = 'Drop and move low-value e2e shot specs (wp)';
    expect(deleteCheckSubject("Merge branch 'main' into e2e-30min-integ-1220", own)).toBe(own);
    expect(deletedTestsMessage('b', ['tests/e2e/x.spec.ts'], deleteCheckSubject("Merge branch 'main' into b", own))).toBeUndefined();
  });
  it('reads the newest own commit when the tip merges any branch (a sibling e2e branch merged in)', () => {
    expect(deleteCheckSubject('Merge e2e-30min-integ-1220 into batch6', 'Drop and move demoted e2e specs, batch 6', true)).toBe('Drop and move demoted e2e specs, batch 6');
  });
  it('accepts a Drop commit anywhere below a merge tip, in its body too', () => {
    const own = ['Tidy docs', 'Drop dead spec\n\nbody', 'Add thing'];
    expect(deletedTestsMessage('b', ['a.test.ts'], deleteCheckSubject("Merge branch 'main' into b", own, true))).toBeUndefined();
    expect(deletedTestsMessage('b', ['a.test.ts'], deleteCheckSubject('Tidy things', ['Tidy', 'Body.\n\nWe remove a.test.ts']))).toBeUndefined();
  });
  it('still refuses when no commit on the branch says why', () => {
    expect(deletedTestsMessage('b', ['a.test.ts'], deleteCheckSubject("Merge branch 'main' into b", ['Tidy docs', 'Add thing'], true))).toContain('a.test.ts');
  });
  it('keeps the tip otherwise', () => {
    expect(deleteCheckSubject('Tidy things', 'Tidy x')).toBe('Tidy things');
    expect(deleteCheckSubject("Merge branch 'main' into b", undefined)).toBe("Merge branch 'main' into b");
  });
});
