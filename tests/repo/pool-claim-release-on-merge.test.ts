import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { lockVerdict, mergedOnMain, readClaims, releaseMergedClaims, writeClaims } from '../../tools/ci/pool-check';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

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

it('an umbrella slug with only non-merge commits is not merged (signature-slot3-morblass landed under sub-slug Merge subjects)', () => {
  const log = () => [
    'Merge Rime Urchin go-live, SIM_VERSION 163 (signature-slot3-morblass-golive-1212)',
    'Hook Rime Urchin and Ash Maw cues into pickCues (signature-slot3-morblass, signature-slot3-sindarosa)',
    'Stack rime urchin cue module onto grave tusks (signature-slot3-morblass)',
  ].join('\n');
  expect(mergedOnMain('signature-slot3-morblass', log)).toBe(false);
  expect(mergedOnMain('signature-slot3-morblass-golive-1212', log)).toBe(true);
});
