import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tierSpecEnv } from '../../tools/ci/nightly-e2e-flags';

// idea arcade-charge-weekly-full-flag-1223: every TTE_E2E_*_FULL flag read anywhere under tests/e2e (specs AND support) is set by the weekly rest run.
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
}
const used = new Set<string>();
for (const f of files(join(__dirname, '..', 'e2e'))) {
  for (const m of readFileSync(f, 'utf8').matchAll(/\bTTE_E2E_[A-Z0-9_]+_FULL\b/g)) used.add(m[0]);
}

describe('weekly rest run sets every rotated-spec full flag', () => {
  it('every flag read in tests/e2e (including support) is in the rest env', () => {
    expect(used.size).toBeGreaterThan(0);
    const env = tierSpecEnv('rest');
    for (const flag of used) expect(env[flag], flag).toBe('1');
  });
});
