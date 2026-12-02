import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readClaims, writeClaims } from '../../tools/ci/pool-check';
import { inflightLines } from '../../tools/ci/pool-check-next';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'pool-inflight-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('pool:check --next in-flight claims', () => {
  it('lists each claiming slug with its keys and worktree', () => {
    const T0 = 1_000_000_000;
    writeClaims(root, { slug: 'b-slug', files: [], shared: ['package.json', 'docs/REPO-MAP.md'], sim: false }, '/w/b', T0);
    writeClaims(root, { slug: 'a-slug', files: [], shared: [], sim: true }, '/w/a', T0);
    expect(inflightLines(readClaims(root, T0))).toEqual([
      'in-flight a-slug: sim (/w/a)',
      'in-flight b-slug: docs/REPO-MAP.md,package.json (/w/b)',
    ]);
  });
  it('prints nothing without claims', () => {
    expect(inflightLines(new Map())).toEqual([]);
  });
});
