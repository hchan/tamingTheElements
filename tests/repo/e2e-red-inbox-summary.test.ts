import { describe, expect, it } from 'vitest';
import { redRowLine, TITLE_MAX, type RedRow } from '../../tools/ci/e2e-red-inbox';

const row = (o: Partial<RedRow>): RedRow => ({ at: 'T', sha: 's', branch: 'b', lane: 'short', machine: 'pc', code: 1, files: ['a.spec.ts:4'], worktree: 'w', ...o });

describe('e2e red inbox summary line (e2e-red-inbox-summary-titles)', () => {
  it('shows the first title next to file:line', () => {
    expect(redRowLine(row({ titles: ['menu opens'] }))).toBe('T short/pc exit 1 a.spec.ts:4 "menu opens"');
  });
  it('truncates long titles and counts the rest', () => {
    const l = redRowLine(row({ files: ['a:1', 'b:2', 'c:3'], titles: ['x'.repeat(200), 'y', 'z'] }));
    expect(l).toContain(`"${'x'.repeat(TITLE_MAX - 3)}..."`);
    expect(l.endsWith('(+2 more)')).toBe(true);
  });
  it('old rows without titles print as before', () => {
    expect(redRowLine(row({}))).toBe('T short/pc exit 1 a.spec.ts:4');
  });
});
