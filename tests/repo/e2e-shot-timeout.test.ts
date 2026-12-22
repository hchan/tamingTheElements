import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { specWithSupportSources } from './helpers/spec-support-sources';

// Nightly 2026-12-15: three shot specs hit the 60 s default (playwright.config.ts `timeout: 60_000`, no global value above 60 s).
// A spec that takes fixed-tick shots, or recorded 30 s or more per test (tools/ci/e2e-durations.json), needs its own
// test.setTimeout(...), test.slow() or a `timeout:` option. Shrink-only: ALLOWLIST is empty today (measured 2026-12-15).
const ROOT = join(__dirname, '..', '..');
const E2E = join(ROOT, 'tests', 'e2e');
const SLOW_SEC_PER_TEST = 30;
const ALLOWLIST: Record<string, string> = {};

const HAS_TIMEOUT = /test\.setTimeout\(|test\.slow\(|\btimeout:\s*\d/;
const FIXED_TICK = /fixedTick|headless-fixed-tick/;

type Durations = Record<string, { sec: number; tests: number }>;

export function shotTimeoutOffenders(specs: Record<string, string>, durations: Durations): string[] {
  return Object.keys(specs)
    .filter((f) => {
      const src = specs[f] ?? '';
      const d = durations[f];
      const slow = d !== undefined && d.tests > 0 && d.sec / d.tests >= SLOW_SEC_PER_TEST;
      return (FIXED_TICK.test(src) || slow) && !HAS_TIMEOUT.test(src);
    })
    .sort();
}

describe('e2e specs that take shots or run long set their own timeout', () => {
  it('the config default is 60 s, so the guard is needed', () => {
    expect(readFileSync(join(ROOT, 'playwright.config.ts'), 'utf8')).toMatch(/^\s*timeout:\s*60_000/m);
  });

  it('no fixed-tick or slow spec relies on the 60 s default', () => {
    const specs: Record<string, string> = {};
    for (const f of readdirSync(E2E).filter((n) => n.endsWith('.spec.ts'))) specs[f] = specWithSupportSources(join(E2E, f)).join('\n');
    const durations = (JSON.parse(readFileSync(join(ROOT, 'tools', 'ci', 'e2e-durations.json'), 'utf8')) as { specs: Durations }).specs;
    const bad = shotTimeoutOffenders(specs, durations).filter((f) => ALLOWLIST[f] === undefined);
    expect(bad, 'add test.setTimeout(180_000) or test.slow()').toEqual([]);
    expect(Object.keys(ALLOWLIST).length).toBeLessThanOrEqual(15);
  });

  it('flags a planted fixed-tick spec and a planted slow spec, passes ones with a timeout', () => {
    const specs = {
      'a.spec.ts': "import { fixedTick } from './x'; test('t', async () => {});",
      'b.spec.ts': "test('t', async () => {});",
      'c.spec.ts': "import { fixedTick } from './x'; test.setTimeout(180_000);",
      'd.spec.ts': "test.slow(); test('t', async () => {});",
    };
    const dur = { 'b.spec.ts': { sec: 72, tests: 2 }, 'd.spec.ts': { sec: 90, tests: 1 } };
    expect(shotTimeoutOffenders(specs, dur)).toEqual(['a.spec.ts', 'b.spec.ts']);
  });

  it('accepts a timeout that lives only in a support helper the spec imports', () => {
    const files: Record<string, string> = {
      '/e/a.spec.ts': "import { setup } from './support/h'; import { fixedTick } from './x';",
      '/e/support/h.ts': "import { inner } from './inner'; export const setup = inner;",
      '/e/support/inner.ts': 'test.setTimeout(180_000);',
      '/e/b.spec.ts': "import { fixedTick } from './x';",
    };
    const read = (p: string): string => {
      const s = files[p];
      if (s === undefined) throw new Error(p);
      return s;
    };
    const join2 = (f: string): string => specWithSupportSources(f, { read }).join('\n');
    const specs = { 'a.spec.ts': join2('/e/a.spec.ts'), 'b.spec.ts': join2('/e/b.spec.ts') };
    expect(shotTimeoutOffenders(specs, {})).toEqual(['b.spec.ts']);
  });
});
