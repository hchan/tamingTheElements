import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

/** Concrete, checkable claims of ADR-0015 (known legacy bugs: reproduce, lock with it.fails, fix on purpose). */
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const adr = read('docs/adr/0015-known-legacy-bugs-policy.md');

describe('ADR-0015 known legacy bugs policy', () => {
  it('is accepted and states the it.fails and SIM_VERSION rules', () => {
    expect(adr).toMatch(/^Status: accepted$/m);
    expect(adr).toContain('`it.fails`');
    expect(adr).toContain('// KNOWN' + '-BUG:<slug>'); // split so the parity tag scan skips the placeholder
    expect(adr).toContain('`SIM_VERSION`');
  });
  it('points at docs/legacy/KNOWN-BUGS.md, which exists', () => {
    expect(adr).toContain('docs/legacy/KNOWN-BUGS.md');
    expect(existsSync(resolve(root, 'docs/legacy/KNOWN-BUGS.md'))).toBe(true);
  });
  it('exports a numeric SIM_VERSION from src/core/version.ts', () => {
    expect(read('src/core/version.ts')).toMatch(/^export const SIM_VERSION = \d+;/m);
  });
  it('tags characterization tests with known-bug slugs', () => {
    const t = read('tests/oracle/known-bugs.characterization.test.ts');
    expect(t).toContain('// KNOWN-BUG:pause-vs-date');
    expect(t).toContain('// KNOWN-BUG:death-in-hud');
  });
  it('locks the correct behaviour with it.fails in port tests', () => {
    const t = read('src/core/rules/garrison.test.ts');
    expect(t).toContain('// KNOWN-BUG:garrison-max-size-unenforced');
    expect(t).toContain('it.fails(');
    expect(read('src/core/sim/systems/debuffs.test.ts')).toContain('// KNOWN-BUG:vines-stacking');
  });
});
