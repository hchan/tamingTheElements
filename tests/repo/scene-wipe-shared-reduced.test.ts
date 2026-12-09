import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every scene that wipes in decides "reduced motion" from the resolved pref (getPrefs().reduceMotion), so the Settings toggle and the OS query cannot drift apart.
describe('scene wipe reduced-motion rule', () => {
  it('Cinematic passes the resolved pref to playSceneWipe', () => {
    const src = readFileSync('src/game/scenes/Cinematic.ts', 'utf8');
    expect(src).toMatch(/playSceneWipe\(this\.cameras\.main, getPrefs\(\)\.reduceMotion\)/);
  });
  it('Arena passes the resolved pref to playSceneWipe (directly or via the wipeIsReduced() method)', () => {
    const src = readFileSync('src/game/scenes/Arena.ts', 'utf8');
    const direct = /playSceneWipe\(this\.cameras\.main, getPrefs\(\)\.reduceMotion\)/.test(src);
    const viaHelper =
      /playSceneWipe\(this\.cameras\.main, this\.wipeIsReduced\(\)\)/.test(src) &&
      /private wipeIsReduced\(\): boolean \{\s*return getPrefs\(\)\.reduceMotion;/.test(src);
    expect(direct || viaHelper).toBe(true);
  });
  it('no scene or the tutorial ORs the OS media query into reduced motion (explicit off must win)', () => {
    for (const f of ['src/game/app/tutorial.ts', 'src/game/scenes/Arena.ts', 'src/game/scenes/Cinematic.ts']) {
      expect(readFileSync(f, 'utf8'), f).not.toContain('prefers-reduced-motion');
    }
  });
});
