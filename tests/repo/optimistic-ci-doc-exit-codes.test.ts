import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');
const sources = ['tools/ci/pool-check.ts', 'tools/ci/pool-disk.ts', 'tools/ci/pool-battery.ts'];

/** Every `export const EXIT_X = <n>` in the pool-check family, parsed from source text. */
const exits = sources.flatMap((f) =>
  [...readFileSync(f, 'utf8').matchAll(/^export const (EXIT_[A-Z_]+) = (\d+);/gm)].map((m) => ({ name: m[1] as string, code: m[2] as string })),
);
const tableCodes = new Set([...doc.matchAll(/^\s*\|\s*(\d+)\s*\|/gm)].map((m) => m[1]));

describe('OPTIMISTIC-CI.md pool:check exit-code table', () => {
  it('finds the exit constants', () => {
    expect(exits.length).toBeGreaterThanOrEqual(9);
  });
  it.each(exits)('lists $name ($code)', ({ code }) => {
    expect(tableCodes.has(code), `exit ${code} missing from the table in docs/OPTIMISTIC-CI.md`).toBe(true);
  });
  it('names the Stop hook default of 15 builders', () => {
    expect(doc).toContain('keeps 15 builders alive');
    expect(doc).not.toMatch(/keeps 10 builders/);
  });
});
