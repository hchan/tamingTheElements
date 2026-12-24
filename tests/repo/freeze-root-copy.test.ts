import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FREEZE_TICKS } from '../../src/core/data/arcade-magic';

// Game code reads core only through its index, which does not export this number, so the player text holds a copy.
describe('Freeze duration shown to players', () => {
  it('matches the sim', () => {
    const source = readFileSync(new URL('../../src/game/platform/cleanse-info.ts', import.meta.url), 'utf8');
    expect(source).toContain(`export const FREEZE_ROOT_TICKS = ${String(FREEZE_TICKS)};`);
  });
});
