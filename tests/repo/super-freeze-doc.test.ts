import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SUPER_FREEZE_TICKS } from '../../src/core/data/arcade';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const determinism = read('docs/DETERMINISM.md');
const fun = read('docs/FUN-DESIGN.md');
const N = String(SUPER_FREEZE_TICKS);
// Old wording of the super freeze at 40 ticks (SIM_VERSION history lines say "was 40" and stay).
const STALE = /40-tick freeze|freezes the game for 40 ticks|deadline for 40 ticks|hitStop \{40/;

describe('super freeze length in the docs', () => {
  it('DETERMINISM.md states the super freeze as SUPER_FREEZE_TICKS', () => {
    expect(determinism).toContain(`freezeUntil\` deadline for ${N} ticks`);
    expect(determinism).not.toMatch(STALE);
  });
  it('FUN-DESIGN.md states the super freeze as SUPER_FREEZE_TICKS', () => {
    expect(fun).toContain(`freezes the game for ${N} ticks`);
    expect(fun).toContain(`hitStop {${N}, cause 2}`);
    expect(fun).toContain(`the ${N}-tick freeze`);
    expect(fun).not.toMatch(STALE);
  });
});
