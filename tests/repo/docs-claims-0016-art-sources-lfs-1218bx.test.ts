import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';
import { existsInRepo } from './helpers/repo-files';

/** Checkable claims of ADR-0016 (art sources in Git LFS). Drift pinned: LFS is still commented out, there is no art/ dir; the ADR now says so. */
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const adr = read('docs/adr/0016-art-sources-in-git-lfs.md');
const xcfCount = (): number => readdirSync(resolve(root, 'imgWorkArea')).filter((f) => f.endsWith('.xcf')).length;

describe('ADR-0016 art sources in Git LFS', () => {
  it('is accepted and names the sources and the runtime formats', () => {
    expect(adr).toMatch(/^Status: accepted$/m);
    expect(adr).toContain('xcf/vsd');
    expect(adr).toContain('exported PNGs and packed atlases');
  });
  it('keeps imgWorkArea with xcf sources', () => {
    expect(xcfCount()).toBeGreaterThan(0);
  });
  it('drift: the LFS filter lines in .gitattributes are still commented out', () => {
    const ga = read('.gitattributes');
    expect(ga).toMatch(/^# \*\.xcf filter=lfs/m);
    expect(ga).not.toMatch(/^\*\.xcf filter=lfs/m);
    expect(ga).toMatch(/^\*\.xcf binary$/m);
    expect(ga).toMatch(/^\*\.vsd binary$/m);
  });
  it('drift: there is no art/ directory (ADR says sources move under art/)', () => {
    expect(existsInRepo(root, 'art')).toBe(false);
  });
  it('states no stale xcf count and the in-place LFS decision (1218ch fix)', () => {
    expect(adr).not.toContain('87 xcf files');
    expect(adr).toContain('in place in `imgWorkArea`');
    expect(adr).toContain('still commented out');
  });
  it('runtime loads PNGs from public/assets/img', () => {
    expect(existsSync(resolve(root, 'public/assets/img'))).toBe(true);
  });
});
