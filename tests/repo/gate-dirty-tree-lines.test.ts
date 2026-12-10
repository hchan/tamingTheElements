import { describe, expect, it } from 'vitest';
import { dirtyTreeLine, sameAsMainLine } from '../../tools/ci/gate-dirty-tree';

const SHA = '0123456789abcdef0123456789abcdef01234567';
const SHORT = SHA.slice(0, 7);

describe('gate-dirty-tree warning lines', () => {
  it('dirtyTreeLine names only the 7-char sha, with its fixed prefix and suffix', () => {
    const line = dirtyTreeLine(SHA);
    expect(line).toContain(SHORT);
    expect(line).not.toContain(SHA);
    expect(line).not.toContain(SHA.slice(0, 8));
    expect(line.startsWith('gate:fast: commit first')).toBe(true);
    expect(line.endsWith('would be ignored')).toBe(true);
  });

  it('sameAsMainLine names only the 7-char sha and says WARNING, equals main and (commit first)', () => {
    const line = sameAsMainLine(SHA);
    expect(line).toContain(SHORT);
    expect(line).not.toContain(SHA);
    expect(line).not.toContain(SHA.slice(0, 8));
    expect(line).toContain('WARNING');
    expect(line).toContain('equals main');
    expect(line).toContain('(commit first)');
  });
});
