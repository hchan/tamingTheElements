import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { E2E_FULL_FLAGS, tierSpecEnv } from '../../tools/ci/nightly-e2e-flags';
import { passthroughEnv } from '../../tools/ci/e2e-route-env';

// idea nightly-e2e-full-flags-1222: rotating specs run every case only under TTE_E2E_*_FULL; the weekly rest run sets them, the nightly does not.
const dir = join(__dirname, '..', 'e2e');
const used = new Set<string>();
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.spec.ts')) continue;
  for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/TTE_E2E_[A-Z0-9]+_FULL/g)) used.add(m[0]);
}

describe('nightly e2e full flags', () => {
  it('finds the flags used by specs', () => {
    expect(used.size).toBeGreaterThan(0);
  });
  it('the rest tier env sets every *_FULL flag a spec reads, and the router forwards each', () => {
    const env = tierSpecEnv('rest');
    for (const flag of used) expect(env[flag], flag).toBe('1');
    expect(passthroughEnv(env)).toEqual(env);
  });
  it('the nightly (important) and full tiers set none', () => {
    expect(tierSpecEnv('important')).toEqual({});
    expect(tierSpecEnv('full')).toEqual({});
  });
  it('the submit hands tierSpecEnv(tier) to the router call', () => {
    expect(readFileSync(join(__dirname, '..', '..', 'tools', 'ci', 'nightly-e2e.ts'), 'utf8')).toContain('tierSpecEnv(tier));');
  });
  it('the constant lists only well-formed flag names', () => {
    for (const f of E2E_FULL_FLAGS) expect(f).toMatch(/^TTE_E2E_[A-Z0-9]+_FULL$/);
  });
});
