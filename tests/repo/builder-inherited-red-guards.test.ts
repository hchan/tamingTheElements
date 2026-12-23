// Pins the inherited-red step in the wp-implementer agent file
// (idea builder-brief-inherited-red-guards-1222, item 4 of coordinator-efficiency-1220c).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
const GUARDS = [
  'e2e-raw-waits.test.ts',
  'touched-specs.test.ts',
  'e2e-nightly-set.test.ts',
  'e2e-durations-sync-src-tests.test.ts',
];

describe('wp-implementer inherited-red step', () => {
  const at = text.indexOf('Inherited-red check');
  it('has the step, placed after the `git merge main` instruction', () => {
    expect(at).toBeGreaterThan(-1);
    expect(text.indexOf('Then run `git merge main`')).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(text.indexOf('Then run `git merge main`'));
  });
  it('names all four guard tests inside the step', () => {
    const step = text.slice(at, text.indexOf('\n2. ', at));
    for (const g of GUARDS) expect(step, g).toContain(g);
  });
  it('says inherited reds are reported as "inherited red: <file:line>" and not fixed', () => {
    const step = text.slice(at, text.indexOf('\n2. ', at));
    expect(step).toContain('"inherited red: <file:line>"');
    expect(step).toContain('not fixed');
  });
});
