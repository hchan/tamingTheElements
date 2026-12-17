import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { successorSlice } from '../../tools/ci/pool-claim-chain';
import { lockVerdict, readClaims, releaseMergedClaims, writeClaims } from '../../tools/ci/pool-check';
import { scratchRoot } from './helpers/scratch-root';

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'pool-chain-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const ideas = [
  { slug: 'assist-hittable-t2', text: '---\nstatus: idea\nblocked-by: assist-hittable-t1\n---\nT2' },
  { slug: 'unrelated-idea', text: '---\nstatus: idea\n---\nx' },
];

it('successorSlice finds the open idea blocked by the slug', () => {
  expect(successorSlice('assist-hittable-t1', ideas)).toBe('assist-hittable-t2');
  expect(successorSlice('assist-hittable-t2', ideas)).toBeUndefined();
});

it('the sim claim survives a slice merge while a successor exists, and ends with the last slice', () => {
  const now = Date.now();
  writeClaims(root, { slug: 'assist-hittable-t1', files: [], shared: [], sim: true }, '/wt/a', now);
  const succ = (s: string) => successorSlice(s, ideas);
  expect(releaseMergedClaims(root, () => true, now, succ)).toEqual(['assist-hittable-t1']);
  const after = readClaims(root, now);
  expect(after.get('sim')?.slug).toBe('assist-hittable-t2');
  expect(after.has('slug:assist-hittable-t1')).toBe(false);
  const t2 = { slug: 'assist-hittable-t2', files: [], shared: [], sim: true };
  expect(lockVerdict(t2, after, now).code).toBe(0);
  expect(lockVerdict({ ...t2, slug: 'someone-else' }, after, now).code).not.toBe(0);
  // last slice: no successor, the sim slot is freed
  writeClaims(root, t2, '/wt/b', now);
  releaseMergedClaims(root, (s) => s === 'assist-hittable-t2', now, succ);
  expect(readClaims(root, now).has('sim')).toBe(false);
});
