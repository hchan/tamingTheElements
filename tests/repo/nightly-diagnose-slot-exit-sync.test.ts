import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Read `export const NAME = <int>;` from a source file by text (importing the modules is avoided on purpose). */
function constant(file: string, name: string): number {
  const text = readFileSync(`${ROOT}${file}`, 'utf8');
  const m = new RegExp(`export const ${name} = (\\d+);`).exec(text);
  if (!m) throw new Error(`${name} not found in ${file}`);
  return Number(m[1]);
}

const SLOT = 'tools/ci/nightly-diagnose-slot.ts';
const DIAG = 'tools/ci/nightly-diagnose.ts';
const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['DIAGNOSE_BRIEF_NEEDED', 'EXIT_NEEDS_FIX'],
  ['DIAGNOSE_ALREADY_MARKED', 'EXIT_MARKED'],
  ['DIAGNOSE_UNAVAILABLE', 'EXIT_UNAVAILABLE'],
];

describe('nightly-diagnose-slot exit codes mirror nightly-diagnose', () => {
  for (const [slot, diag] of PAIRS) {
    it(`${slot} equals ${diag}`, () => {
      expect(constant(SLOT, slot)).toBe(constant(DIAG, diag));
    });
  }
  it('the three codes are distinct', () => {
    const values = PAIRS.map(([slot]) => constant(SLOT, slot));
    expect(new Set(values).size).toBe(3);
  });
});
