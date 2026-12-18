import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { resolveRoute, ROUTE_NAMES } from '../../src/ui/router';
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

  it('prototype-ish hashes (the legacy #constructor bug) fall back to main', () => {
    for (const h of ['#constructor', '#__proto__', '#toString', '#hasOwnProperty']) {
      expect(resolveRoute(h)).toEqual({ name: 'main', param: null });
    }
  });

  it('unknown and empty hashes go to the main menu (the home route)', () => {
    expect(resolveRoute('#nope')).toEqual({ name: 'main', param: null });
    expect(resolveRoute('')).toEqual({ name: 'main', param: null });
  });

  it('listed route names resolve to themselves, and the table has a main route', () => {
    expect(ROUTE_NAMES).toContain('main');
    for (const n of ['main', 'settings', 'about', 'online', 'help']) expect(resolveRoute(`#${n}`).name).toBe(n);
  });

  it('is hash based, so no server rewrite is needed', () => {
    expect(readFileSync(resolve(root, 'src/ui/router.ts'), 'utf8')).toContain('hashchange');
  });
});
