import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/DETERMINISM.md', 'utf8');
const src = readFileSync('src/core/data/arcade.ts', 'utf8');

function codeConst(name: string): string {
  const m = new RegExp(`export const ${name} = (\\d+);`).exec(src);
  if (!m?.[1]) throw new Error(`${name} not found in src/core/data/arcade.ts`);
  return m[1];
}

describe('DETERMINISM.md stun cap constants', () => {
  it('states the current JUGGLE_STUN_STEP and COMBO_STUN_CAP_TICKS', () => {
    expect(doc).toContain(
      `now ${codeConst('JUGGLE_STUN_STEP')} and ${codeConst('COMBO_STUN_CAP_TICKS')} in \`src/core/data/arcade.ts\``,
    );
  });
  it('states the current SUPER_COMBO_STUN_CAP_TICKS', () => {
    expect(doc).toContain(`retuned later; now ${codeConst('SUPER_COMBO_STUN_CAP_TICKS')}) game ticks`);
  });
  it('states the current STUN_IMMUNE_TICKS', () => {
    expect(doc).toContain(`\`STUN_IMMUNE_TICKS\` (${codeConst('STUN_IMMUNE_TICKS')};`);
  });
});
