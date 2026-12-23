import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { e2eFullFlags, tierSpecEnv } from '../../tools/ci/nightly-e2e-flags';
import { passthroughEnv } from '../../tools/ci/e2e-route-env';

// idea nightly-e2e-full-flags-1222: rotating specs run every case only under TTE_E2E_*_FULL; the weekly rest run sets them, the nightly does not.
const dir = join(__dirname, '..', 'e2e');
const used = new Set<string>();
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.spec.ts')) continue;
  for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/\bTTE_E2E_[A-Z0-9_]+_FULL\b/g)) used.add(m[0]);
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
  it('derives only well-formed flag names, sorted', () => {
    const flags = e2eFullFlags();
    for (const f of flags) expect(f).toMatch(/^TTE_E2E_[A-Z0-9_]+_FULL$/);
    expect(flags).toEqual([...flags].sort());
  });
  it('a new flag in a spec or support file is picked up with no list edit (idea nightly-e2e-full-flags-auto-1223)', () => {
    const root = join(__dirname, '..', '..', '.scratch', 'nightly-e2e-full-flags-auto-1223', 'fixture');
    mkdirSync(join(root, 'tests', 'e2e', 'support'), { recursive: true });
    writeFileSync(join(root, 'tests', 'e2e', 'a.spec.ts'), 'if (process.env.TTE_E2E_NEW_THING_FULL) {}\nTTE_E2E_NEW_THING_FULL;\n');
    writeFileSync(join(root, 'tests', 'e2e', 'support', 'h.ts'), "const x = 'TTE_E2E_AAA_FULL';\n");
    expect(e2eFullFlags(root)).toEqual(['TTE_E2E_AAA_FULL', 'TTE_E2E_NEW_THING_FULL']);
    expect(tierSpecEnv('rest', root)).toEqual({ TTE_E2E_AAA_FULL: '1', TTE_E2E_NEW_THING_FULL: '1' });
    expect(tierSpecEnv('important', root)).toEqual({});
    expect(tierSpecEnv('full', root)).toEqual({});
  });
});
