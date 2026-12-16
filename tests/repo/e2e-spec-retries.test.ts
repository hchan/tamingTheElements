import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A per-spec `retries` in describe.configure/test.use overrides the global policy (TTE_E2E_RETRIES) and hides flakes.
// Shrink-only: a stale entry fails too. Removal plan: ideas/brainstorm/e2e-remove-spec-retries.md.
const E2E = join(__dirname, '..', 'e2e');
const ALLOWLIST: Record<string, string> = {
  'signature-fx.spec.ts': 'retries: 3 at line 10; see ideas/brainstorm/e2e-remove-spec-retries.md',
  'hit-feel-capture.spec.ts': 'retries: 3 at line 14; see ideas/brainstorm/e2e-remove-spec-retries.md',
};

const RETRIES = /test\.(?:describe\.configure|use)\(\s*\{[^}]*\bretries\s*:/;

export function retriesOffenders(specs: Record<string, string>): string[] {
  return Object.keys(specs).filter((f) => RETRIES.test(specs[f] ?? '')).sort();
}

function readSpecs(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of readdirSync(E2E).filter((n) => n.endsWith('.spec.ts'))) out[f] = readFileSync(join(E2E, f), 'utf8');
  return out;
}

describe('per-spec e2e retries', () => {
  it('detects retries in describe.configure and test.use on an inline string', () => {
    expect(retriesOffenders({ 'a.spec.ts': 'test.describe.configure({ retries: 3 });' })).toEqual(['a.spec.ts']);
    expect(retriesOffenders({ 'b.spec.ts': 'test.use({ viewport: null, retries: 1 });' })).toEqual(['b.spec.ts']);
    expect(retriesOffenders({ 'c.spec.ts': 'test.describe.configure({ workers: 1 }); // a press retries' })).toEqual([]);
  });

  it('only allowlisted specs set retries, and no allowlist entry is stale', () => {
    const found = retriesOffenders(readSpecs());
    expect(found.filter((f) => !(f in ALLOWLIST))).toEqual([]);
    expect(Object.keys(ALLOWLIST).filter((f) => !found.includes(f))).toEqual([]);
  });
});
