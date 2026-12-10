import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

describe('pc-gate-alarms.ts', () => {
  it('has no runtime import of ./pc-gate (type-only Deps is fine)', () => {
    const src = readFileSync(join(repoRoot, 'tools/ci/pc-gate-alarms.ts'), 'utf8');
    const imports = src.split('\n').filter((l) => /^import\b/.test(l) && /from '\.\/pc-gate'/.test(l));
    expect(imports.length).toBeGreaterThan(0);
    for (const l of imports) expect(l).toMatch(/^import type\b/);
  });
});
