import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const report = read('docs/BALANCE-24-REPORT.md');
const todo = read('docs/legacy/TODO-legacy.md');
const home = read('docs/legacy/home.md');

describe('BALANCE-24-REPORT.md claims', () => {
  it('measured build SIM_VERSION is not newer than the current one', () => {
    const cited = Number(/`SIM_VERSION` (\d+)/.exec(report)?.[1]);
    const current = Number(/export const SIM_VERSION = (\d+);/.exec(read('src/core/version.ts'))?.[1]);
    expect(cited).toBeGreaterThan(0);
    expect(cited).toBeLessThanOrEqual(current);
  });

  it('the command uses tools that exist and flags run-match.ts accepts', () => {
    expect(existsSync('tools/ci/cpu-slot.ts')).toBe(true);
    const src = read('tools/sim/run-match.ts');
    for (const flag of ['tournament', 'ruleset', 'roster', 'team-size', 'ai-level', 'seeds', 'seed', 'json']) {
      expect(report, flag).toContain(`--${flag}`);
      expect(src, flag).toContain(flag);
    }
    expect(src).toContain("'full'");
  });

  it('cited ideas and docs exist, and the doc lists 24 heroes per table', () => {
    expect(existsSync('ideas/done/balance-report-24-heroes-after-roster24.md')).toBe(true);
    expect(existsSync('ideas/done/balance-24-report-hard-ai-spread.md')).toBe(true);
    expect(read('docs/BALANCE.md')).toContain('Plan round R5');
    const table = /\| Hero \|.*?\n\n/s.exec(report)?.[0] ?? '';
    expect(table.split('\n').filter((l) => /^\| [a-z]+ \|/.test(l))).toHaveLength(24);
  });
});

describe('legacy docs claims', () => {
  it('relative links resolve', () => {
    expect(existsSync('docs/legacy/KNOWN-BUGS.md')).toBe(true);
    expect(existsSync('docs/NETCODE.md')).toBe(true);
    expect(todo).toContain('(../NETCODE.md)');
    expect(todo).toContain('(KNOWN-BUGS.md)');
  });

  it('cited known-bug slugs are in KNOWN-BUGS.md', () => {
    const bugs = read('docs/legacy/KNOWN-BUGS.md');
    for (const slug of ['garrison-max-size-unenforced', 'garrison-sort-ignored', 'vines-stacking', 'pause-vs-date']) {
      expect(todo, slug).toContain(`\`${slug}\``);
      expect(bugs, slug).toContain(slug);
    }
  });

  it('the Snag unlocked notice and parity row V25 match PARITY.md', () => {
    expect(todo).toContain('"Snag unlocked!" notice');
    expect(todo).toContain('parity row V25');
    expect(read('docs/PARITY.md')).toMatch(/\| V25 \| "Snag unlocked!"/);
  });

  it('home.md keeps the 3-elemental team and the credited inspirations', () => {
    expect(home).toContain('team\nof 3 elementals');
    expect(home).toContain('Archon II, World of Warcraft Pet Battles and Marvel vs Capcom');
  });
});
