import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { lockVerdict, mergedOnMain, readClaims, releaseMergedClaims, writeClaims } from '../../tools/ci/pool-check';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'pool-merged-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

it('a claim whose slug merged to main no longer holds its shared files or the sim slot', () => {
  const now = Date.now();
  writeClaims(root, { slug: 'merged-one', files: [], shared: ['package.json'], sim: true }, '/wt/a', now);
  writeClaims(root, { slug: 'running-one', files: [], shared: ['docs/REPO-MAP.md'], sim: false }, '/wt/b', now);
  const want = { slug: 'next', files: [], shared: ['package.json', 'docs/REPO-MAP.md'], sim: true };
  expect(lockVerdict(want, readClaims(root, now)).code).not.toBe(0);
  expect(releaseMergedClaims(root, (s) => s === 'merged-one', now)).toEqual(['merged-one']);
  const after = readClaims(root, now);
  expect(new Set([...after.values()].map((c) => c.slug))).toEqual(new Set(['running-one']));
  expect(lockVerdict({ ...want, shared: ['package.json'], sim: true }, after).code).toBe(0);
});

it('mergedOnMain matches only a Merge subject ending in (slug)', () => {
  const log = (s: string) => () => s;
  expect(mergedOnMain('x-y', log('Merge Merge thing (x-y)\nfoo'))).toBe(true);
  expect(mergedOnMain('x-y', log('Add idea x-y (x-y)\nMerge other (x-y-2)'))).toBe(false);
});
