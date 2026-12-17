import { describe, expect, it } from 'vitest';
import { resolveSheetsConflict, SHEETS_FILE, sheetsConflictPlan } from '../../tools/ci/merge-queue-sheets-conflict';

describe('merge:queue sheets.generated.json conflict', () => {
  it('repacks when the sheet index is the only conflicted file', () => {
    expect(sheetsConflictPlan([SHEETS_FILE])).toBe('repack');
  });
  it('does not resolve sheets plus another file, other files alone, or nothing', () => {
    expect(sheetsConflictPlan([SHEETS_FILE, 'src/a.ts'])).toBe('none');
    expect(sheetsConflictPlan(['src/a.ts'])).toBe('none');
    expect(sheetsConflictPlan([])).toBe('none');
  });
  it('takes theirs, repacks, tests, then stages; a failing step stops it', () => {
    const calls: string[] = [];
    const io = (failOn?: string) => ({
      git: (a: string[]) => (calls.push(`git ${a.join(' ')}`), 0),
      corepack: (a: string[]) => (calls.push(`corepack ${a.join(' ')}`), a.join(' ').includes(failOn ?? '\0') ? 1 : 0),
    });
    expect(resolveSheetsConflict(io())).toBe(true);
    expect(calls[0]).toBe(`git checkout --theirs -- ${SHEETS_FILE}`);
    expect(calls[1]).toContain('assets:sheets');
    expect(calls[2]).toContain('sprite-sheets.test.ts');
    expect(calls[3]).toBe(`git add ${SHEETS_FILE}`);
    calls.length = 0;
    expect(resolveSheetsConflict(io('sprite-sheets'))).toBe(false);
    expect(calls.some((c) => c.startsWith('git add'))).toBe(false);
  });
});
