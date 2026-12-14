import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as facade from '../../tools/ci/pool-check';
import { readClaims, releaseClaims, writeClaims } from '../../tools/ci/pool-claim-store';
import { EXIT_SIM_BUSY, filesOverlap, lockVerdict } from '../../tools/ci/pool-lock-verdict';

describe('pool-check split seams', () => {
  it('pool-check re-exports the split modules unchanged', () => {
    expect(facade.lockVerdict).toBe(lockVerdict);
    expect(facade.readClaims).toBe(readClaims);
    expect(facade.writeClaims).toBe(writeClaims);
  });
  it('verdict module is pure: sim slot held by another slug gives 12, globs overlap', () => {
    const claims = new Map([['sim', { slug: 'a', worktree: '', since: 0, key: 'sim' }]]);
    expect(lockVerdict({ slug: 'b', files: [], shared: [], sim: true }, claims).code).toBe(EXIT_SIM_BUSY);
    expect(filesOverlap('tools/ci/*.ts', 'tools/ci/x.ts')).toBe(true);
  });
  it('store round-trips a claim and releases it', () => {
    const root = mkdtempSync(join(process.cwd(), '.scratch', 'claim-split-'));
    try {
      writeClaims(root, { slug: 's', files: ['a.ts'], shared: [], sim: false }, '/wt', 100);
      expect([...readClaims(root, 200).values()].map((c) => c.slug)).toEqual(['s']);
      expect(releaseClaims(root, 's')).toBe(1);
      expect(readClaims(root, 200).size).toBe(0);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
