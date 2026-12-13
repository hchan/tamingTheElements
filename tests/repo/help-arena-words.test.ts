import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TERRAIN_FIRE_BURN_ENABLED } from '../../src/core/sim/arcade-numbers';
import { ARENA_AIR_DIVERT, ARENA_FIRE_BURN, ARENA_NOTES, ARENA_PATCHES } from '../../src/ui/screens/help-guide';

// Help copy duplicates the floor-patch and badge words (the ui layer cannot import game/fx); this pins them to the real ones.
// The source is read as text: importing terrain-fx would drag DOM types into the node-only test project.
const src = readFileSync('src/game/fx/terrain-fx.ts', 'utf8');

function wordsOf(name: string): string[] {
  const m = new RegExp(`export const ${name} = \\[([^\\]]+)\\]`).exec(src);
  if (!m?.[1]) throw new Error(`${name} not found in terrain-fx.ts`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1] ?? '');
}

describe('Help "Reading the arena" words', () => {
  it('names every floor patch word, and every buff badge word', () => {
    const patch = wordsOf('PATCH_WORDS');
    const buff = wordsOf('BUFF_WORDS');
    expect(patch).toHaveLength(4);
    expect(buff).toHaveLength(4);
    const patches = ARENA_PATCHES.join(' | ');
    for (const w of patch) expect(patches).toContain(w);
    const notes = ARENA_NOTES.join(' | ');
    for (const w of buff) expect(notes).toContain(w);
  });

  it('tells players about the air divert, in plain words', () => {
    expect(ARENA_NOTES).toContain(ARENA_AIR_DIVERT);
    expect(ARENA_AIR_DIVERT).toMatch(/air stage/);
    expect(ARENA_AIR_DIVERT).toMatch(/not air/);
    expect(ARENA_AIR_DIVERT).toMatch(/bend downward/);
    expect(ARENA_AIR_DIVERT).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('tells players about the fire burn, in plain words', () => {
    expect(ARENA_FIRE_BURN).toBe('A hero of another element standing on a fire patch is burned.');
    expect(TERRAIN_FIRE_BURN_ENABLED).toBe(true);
    expect(ARENA_NOTES).toContain(ARENA_FIRE_BURN);
  });
});
