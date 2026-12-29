import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SFX_MUTE_KEY } from '../../src/game/platform/mute-key';
import { SERIF_FONT } from '../../src/game/fx/fx-font';

const ROOT = resolve(__dirname, '../..');

/** Leaf modules whose header promises they import nothing (mute-key is a one-constant leaf). */
const LEAVES = [
  'src/game/platform/mute-key.ts',
  'src/game/fx/fx-font.ts',
  'src/game/platform/battle-window-events.ts',
  'src/game/views/floor-state.ts',
];

const IMPORT_LINE = /^\s*(import\b|export\b[^\n]*\bfrom\b)/m;

describe('leaf modules import nothing', () => {
  it.each(LEAVES)('%s has no import or export-from line', (file) => {
    expect(readFileSync(resolve(ROOT, file), 'utf8')).not.toMatch(IMPORT_LINE);
  });

  it('pins the leaf constants', () => {
    expect(SFX_MUTE_KEY).toBe('Taming the Elements.muted');
    expect(SERIF_FONT.length).toBeGreaterThan(0);
  });
});
