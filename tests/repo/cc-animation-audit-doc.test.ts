import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOC = readFileSync(`${ROOT}docs/CC-ANIMATION-AUDIT.md`, 'utf8');
const CORE = ['data/arcade.ts', 'data/arcade-traps.ts'].map((f) => readFileSync(`${ROOT}src/core/${f}`, 'utf8')).join('\n');

describe('CC-ANIMATION-AUDIT "dark by default" flags are really off in src/core', () => {
  const flags = [...DOC.matchAll(/dark by default: `(\w+)`/g)].map((m) => m[1] as string);

  it('the doc names static as live since SIM_VERSION 170, and STATIC_ENABLED is true in src/core', () => {
    expect(DOC).toMatch(/\| 22 \| static \(live since SIM_VERSION 170: `STATIC_ENABLED`\)/);
    const m = /export const STATIC_ENABLED\s*(?::\s*boolean)?\s*=\s*(true|false)/.exec(CORE);
    expect(m, 'STATIC_ENABLED declaration').not.toBeNull();
    expect(m?.[1]).toBe('true');
  });

  for (const flag of new Set(flags)) {
    it(`${flag} is false in src/core`, () => {
      const m = new RegExp(`export const ${flag}\\s*(?::\\s*boolean)?\\s*=\\s*(true|false)`).exec(CORE);
      expect(m, `${flag} declaration`).not.toBeNull();
      expect(m?.[1]).toBe('false');
    });
  }
});
