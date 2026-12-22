import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Ratchet on page-error coverage in tests/e2e: a spec is covered when it references `collectErrors` (tests/e2e/parity/helpers.ts)
 * or listens for `pageerror` itself, so a page exception can fail it. (tests/e2e/support/test.ts also mentions `pageerror`, but only
 * records it for failure attachments and never fails a test, so a spec importing it is not counted; no spec does today.)
 * A spec also counts as covered when it imports a local `support/` helper that does so (helpers that own the collector).
 * Specs not covered are listed in fixtures/e2e-page-errors.json. The list may only shrink: a new uncovered spec fails, and so does a
 * listed spec that is now covered or gone (remove it from the JSON). Regenerate with TTE_UPDATE_FIXTURES=1 (say why in the commit).
 */

const ROOT = join(__dirname, '..', 'e2e');
const FIXTURE = join(__dirname, 'fixtures', 'e2e-page-errors.json');
const COVERED = /\bcollectErrors\b|['"]pageerror['"]/;

function listSpecs(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...listSpecs(p));
    else if (e.endsWith('.spec.ts')) out.push(p);
  }
  return out;
}

export function isCovered(source: string): boolean {
  return COVERED.test(source);
}

const SUPPORT_IMPORT = /from\s+['"](\.{1,2}\/(?:[\w-]+\/)*support\/[\w-]+)['"]/g;

/** Covered directly, or through an imported tests/e2e support helper that collects page errors. */
export function specCovered(file: string): boolean {
  const src = readFileSync(file, 'utf8');
  if (isCovered(src)) return true;
  for (const m of src.matchAll(SUPPORT_IMPORT)) {
    const rel = m[1] ?? '';
    if (rel.endsWith('/support/test')) continue; // records pageerror for attachments only, never fails a test
    const helper = join(dirname(file), `${rel}.ts`);
    try {
      if (isCovered(readFileSync(helper, 'utf8'))) return true;
    } catch {
      /* not a .ts helper */
    }
  }
  return false;
}

const specs = listSpecs(ROOT).map((f) => relative(ROOT, f)).sort();
const uncovered = specs.filter((s) => !specCovered(join(ROOT, s)));

if (process.env.TTE_UPDATE_FIXTURES === '1') writeFileSync(FIXTURE, `${JSON.stringify(uncovered, null, 2)}\n`);

const allow = JSON.parse(readFileSync(FIXTURE, 'utf8')) as string[];

describe('e2e page errors (ratchet)', () => {
  it('scan finds specs (non-empty guard)', () => {
    expect(specs.length).toBeGreaterThan(100);
    expect(uncovered.length).toBeLessThan(specs.length);
  });

  it('every spec collects page errors (collectErrors / pageerror) or is allowlisted', () => {
    expect(uncovered.filter((s) => !allow.includes(s))).toEqual([]);
  });

  it('the allowlist is sorted, has no duplicates, and lists only existing, still-uncovered specs (list may only shrink)', () => {
    expect([...allow].sort()).toEqual(allow);
    expect(new Set(allow).size).toBe(allow.length);
    expect(allow.filter((s) => !specs.includes(s))).toEqual([]);
    expect(allow.filter((s) => specs.includes(s) && !uncovered.includes(s))).toEqual([]);
  });
});

describe('e2e page errors (detector)', () => {
  it('recognises collectErrors and pageerror listeners only', () => {
    expect(isCovered("const errors = collectErrors(page);")).toBe(true);
    expect(isCovered("page.on('pageerror', (e) => x(e));")).toBe(true);
    expect(isCovered("page.on('console', () => 1);")).toBe(false);
  });
});
