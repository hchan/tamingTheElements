import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const doc = readFileSync(resolve(root, 'docs/adr/0012-hash-router-route-table.md'), 'utf8');

describe('ADR-0012 hash router with an explicit route table', () => {
  it('is accepted and describes an explicit table', () => {
    expect(doc).toContain('Status: accepted');
    expect(doc).toContain('explicit table');
  });

  it('the router and its test file exist', () => {
    expect(existsSync(resolve(root, 'src/ui/router.ts'))).toBe(true);
    expect(existsSync(resolve(root, 'src/ui/router.test.ts'))).toBe(true);
  });

  it('the router test pins the legacy #constructor fallback and unknown hashes', () => {
    // src/ui/router pulls DOM types, which the Node tests/repo typecheck lacks; its own test covers behaviour.
    const t = readFileSync(resolve(root, 'src/ui/router.test.ts'), 'utf8');
    for (const h of ['#constructor', '#__proto__', '#nope']) expect(t).toContain(h);
  });

  it('is hash based, so no server rewrite is needed', () => {
    expect(readFileSync(resolve(root, 'src/ui/router.ts'), 'utf8')).toContain('hashchange');
  });
});
