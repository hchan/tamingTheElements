import { describe, expect, it } from 'vitest';
import type { RedRow } from '../../tools/ci/e2e-red-inbox';
import { e2eRedLines } from '../../tools/ci/red-inbox-cli';

const row = (o: Partial<RedRow>): RedRow => ({ at: 't1', sha: 'x', branch: 'b', lane: 'short', machine: 'pc', code: 1, files: [], worktree: 'w', ...o });

describe('e2eRedLines (red-inbox-cli-e2eredlines-test)', () => {
  it('empty input gives no lines', () => {
    expect(e2eRedLines([])).toEqual([]);
  });
  it('one row with files joins them with ", "', () => {
    expect(e2eRedLines([row({ files: ['a.spec.ts', 'b.spec.ts'], code: 3 })])).toEqual(['e2e red  t1  short/pc  exit 3  a.spec.ts, b.spec.ts']);
  });
  it('a row with no files has no trailing detail', () => {
    expect(e2eRedLines([row({ lane: 'full', machine: 'mac', code: 2 })])).toEqual(['e2e red  t1  full/mac  exit 2']);
  });
  it('unreadable > 0 replaces the file list', () => {
    expect(e2eRedLines([row({ files: ['a.spec.ts'], unreadable: 2 })])).toEqual(['e2e red  t1  short/pc  exit 1  reports unreadable: 2']);
  });
  it('unreadable 0 or undefined falls back to files', () => {
    expect(e2eRedLines([row({ files: ['a'], unreadable: 0 })])).toEqual(['e2e red  t1  short/pc  exit 1  a']);
    expect(e2eRedLines([row({ files: ['a'] })])).toEqual(['e2e red  t1  short/pc  exit 1  a']);
  });
  it('several rows keep input order, one line each', () => {
    const out = e2eRedLines([row({ at: 'A', files: ['a'] }), row({ at: 'B', unreadable: 1 }), row({ at: 'C' })]);
    expect(out).toEqual(['e2e red  A  short/pc  exit 1  a', 'e2e red  B  short/pc  exit 1  reports unreadable: 1', 'e2e red  C  short/pc  exit 1']);
  });
});
