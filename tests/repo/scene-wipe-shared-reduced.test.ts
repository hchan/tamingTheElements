import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every scene that wipes in decides "reduced motion" through wipeReduced, so the Settings toggle and the OS query cannot drift apart.
describe('scene wipe reduced-motion rule', () => {
  it('Cinematic passes wipeReduced to playSceneWipe', () => {
    const src = readFileSync('src/game/scenes/Cinematic.ts', 'utf8');
    expect(src).toMatch(/playSceneWipe\(this\.cameras\.main, wipeReduced\(/);
  });
  it('Arena passes wipeReduced to playSceneWipe (directly or via the wipeIsReduced() method that calls it)', () => {
    const src = readFileSync('src/game/scenes/Arena.ts', 'utf8');
    const direct = /playSceneWipe\(this\.cameras\.main, wipeReduced\(/.test(src);
    const viaHelper =
      /playSceneWipe\(this\.cameras\.main, this\.wipeIsReduced\(\)\)/.test(src) &&
      /private wipeIsReduced\(\): boolean \{\s*return wipeReduced\(/.test(src);
    expect(direct || viaHelper).toBe(true);
  });
});
