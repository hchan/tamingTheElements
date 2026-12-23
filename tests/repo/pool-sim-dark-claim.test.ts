import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lockVerdict, parseArgs, readClaims, writeClaims, type Brief } from '../../tools/ci/pool-check';
import { inflightLines } from '../../tools/ci/pool-check-next';
import { isSimDarkClaim, simDarkBreaches } from '../../tools/ci/mq-add-sim-dark';

const ROOT = join(import.meta.dirname, '..', '..', '.scratch', 'pool-sim-dark-claim-test');
const brief = (slug: string, over: Partial<Brief> = {}): Brief => ({ slug, files: [], shared: [], sim: false, ...over });

beforeEach(() => { rmSync(ROOT, { recursive: true, force: true }); mkdirSync(ROOT, { recursive: true }); });
afterEach(() => { rmSync(ROOT, { recursive: true, force: true }); });

describe('pool:check --sim dark', () => {
  it('parses --sim dark', () => {
    expect(parseArgs(['x-1', '--sim', 'dark'])?.brief.dark).toBe(true);
    expect(parseArgs(['x-1', '--sim', 'maybe'])).toBeUndefined();
  });

  it('a dark claim succeeds while a --sim yes claim holds the slot, and is recorded as sim-dark', () => {
    const now = Date.now();
    writeClaims(ROOT, brief('holder', { sim: true }), '/w/holder', now);
    const dark = brief('dark-1', { sim: false, dark: true, files: ['src/core/flagged.ts'] });
    expect(lockVerdict(dark, readClaims(ROOT, now), now).code).toBe(0);
    writeClaims(ROOT, dark, '/w/dark', now);
    const claims = readClaims(ROOT, now);
    expect(claims.get('sim')?.slug).toBe('holder');
    expect(claims.has('sim-dark:dark-1')).toBe(true);
    expect(inflightLines(claims).find((l) => l.startsWith('in-flight dark-1'))).toContain('sim-dark');
  });

  it('a dark claim still honours the shared-file refusal', () => {
    const now = Date.now();
    writeClaims(ROOT, brief('holder', { shared: ['package.json'] }), '/w/holder', now);
    expect(lockVerdict(brief('dark-2', { dark: true, shared: ['package.json'] }), readClaims(ROOT, now), now).code).toBe(11);
  });

  it('a --sim yes claim still gets 12 while another --sim yes holds the slot', () => {
    const now = Date.now();
    writeClaims(ROOT, brief('holder', { sim: true }), '/w/holder', now);
    expect(lockVerdict(brief('other', { sim: true }), readClaims(ROOT, now), now).code).toBe(12);
  });
});

describe('mq-add sim-dark guard', () => {
  it('refuses a golden, a balance baseline and a SIM_VERSION change', () => {
    expect(simDarkBreaches(['tests/fixtures/replays/a.json'], '')).toHaveLength(1);
    expect(simDarkBreaches(['tests/fixtures/balance/b.json'], '')).toHaveLength(1);
    expect(simDarkBreaches(['src/core/version.ts'], '-export const SIM_VERSION = 173;\n+export const SIM_VERSION = 174;\n')).toHaveLength(1);
  });

  it('allows code behind a flag, tests and an unrelated version.ts edit', () => {
    expect(simDarkBreaches(['src/core/flagged.ts', 'tests/core/flagged.test.ts', 'src/core/version.ts'], '+// note about SIM_VERSION\n')).toEqual([]);
  });

  it('finds the sim-dark claim by slug or wt- branch name only', () => {
    const now = Date.now();
    writeClaims(ROOT, brief('dark-3', { dark: true }), '/w/d', now);
    expect(isSimDarkClaim(ROOT, [undefined, 'wt-dark-3'], now)).toBe(true);
    expect(isSimDarkClaim(ROOT, ['other'], now)).toBe(false);
  });
});
