import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every scene that wipes in decides "reduced motion" through wipeReduced, so the Settings toggle and the OS query cannot drift apart.
describe('scene wipe reduced-motion rule', () => {
  for (const scene of ['Arena', 'Cinematic']) {
    it(`${scene} passes wipeReduced to playSceneWipe`, () => {
      const src = readFileSync(`src/game/scenes/${scene}.ts`, 'utf8');
      expect(src).toMatch(/playSceneWipe\(this\.cameras\.main, wipeReduced\(/);
    });
  }
});
