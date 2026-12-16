import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** A backticked path followed within 40 chars by "planned" or "does not exist" must really be missing. */
describe('FUN-DESIGN.md does not call existing paths planned', () => {
  const doc = readFileSync(join(ROOT, 'docs/FUN-DESIGN.md'), 'utf8');
  it('every path marked planned or non-existent is absent', () => {
    const re = /`([\w./-]+\/[\w./-]+)`(?=[^\n]{0,40}(?:planned|does not exist))/g;
    const bad = [...doc.matchAll(re)].map((m) => m[1] ?? '').filter((p) => existsSync(join(ROOT, p)));
    expect(bad).toEqual([]);
  });
});
