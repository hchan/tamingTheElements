import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string): string => readFileSync(`${ROOT}${p}`, 'utf8');

/** Script -> docs that list its exit codes. Every `export const EXIT_X = n` must be named in each doc. */
const SCRIPTS: Record<string, { rules: string[]; flows: string[] }> = {
  'tools/ci/nightly-diagnose.ts': {
    rules: ['.claude/rules/coordinator-loop.md'], // "exit N"
    flows: ['docs/PROCESS-FLOW.md'], // "exit N" and the constant name
  },
};

describe('documented exit codes match script constants', () => {
  for (const [script, { rules, flows }] of Object.entries(SCRIPTS)) {
    const consts = [...read(script).matchAll(/export const (EXIT_[A-Z_]+) = (\d+);/g)].map((m) => ({ name: m[1] ?? '', code: m[2] ?? '' }));
    it(`${script} exports exit constants`, () => {
      expect(consts.length).toBeGreaterThan(0);
    });
    for (const { name, code } of consts) {
      for (const doc of rules) {
        it(`${doc} names exit ${code} (${name} in ${script})`, () => {
          expect(read(doc)).toMatch(new RegExp(`exit ${code}\\b`));
        });
      }
      for (const doc of flows) {
        it(`${doc} names exit ${code} and ${name} (${script})`, () => {
          const text = read(doc);
          expect(text).toMatch(new RegExp(`exit ${code}\\b|\\b${code} \\(`));
          expect(text).toContain(name);
        });
      }
    }
  }
});
