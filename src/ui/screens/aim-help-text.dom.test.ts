import { describe, expect, it } from 'vitest';
import { firstRunLines } from '../../game/app/first-run-hint';
import { HERO_EFFECT } from '../../game/platform/ability-text';
import { DEFAULT_BINDINGS } from '../../game/platform/input/bindings';
import { LESSONS } from './help-guide';

/** Only a held diagonal overrides the auto-faced aim (`isDiagonal8` in movement.ts, pinned by aim-audit-1218aw.test.ts). */
describe('the aiming help says what the sim does', () => {
  it.each([
    ['first-fight hint', firstRunLines(DEFAULT_BINDINGS).join(' ')],
    ['main attack', HERO_EFFECT.primary],
    ['Help screen', LESSONS.map((l) => l.text).join(' ')],
  ])('%s: hold a diagonal to aim', (_where, text) => {
    expect(text).toMatch(/hold a diagonal to aim/i);
    expect(text).not.toMatch(/hold a direction/i);
  });
});
