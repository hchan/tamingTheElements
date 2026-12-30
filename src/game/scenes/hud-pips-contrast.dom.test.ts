// @vitest-environment happy-dom
// The round pips are drawn once per won round: a contrast setting that changes during a fight must redraw them too
// (round-pips-keep-old-contrast-1230). Real rules, real Arena and HUD under the fake Phaser.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import { characterId } from '@core/index';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { setSavedPrefs } from '../platform/a11y/prefs';
import { buildRoundEndRig, endRound, toFight, type Rig } from './round-end-testkit';

const WHITE = String(0xffffff);
/** The round view's pip drawing (its own depth). */
const pips = (rig: Rig): string => rig.drawn().filter((l) => l.startsWith('graphics d110 ') && l.includes('fillCircle')).join('\n');

afterEach(() => { setSavedPrefs({}); vi.restoreAllMocks(); });

describe('the round pips when high contrast changes during a fight', () => {
  it('are redrawn white, and back again', async () => {
    const rig = await buildRoundEndRig({ ...DEFAULT_PICK, player: characterId('rokcore'), enemy: characterId('rokcore') }, 1);
    toFight(rig);
    endRound(rig, 'ko');
    toFight(rig);
    const plain = pips(rig);
    expect(plain).not.toBe('');
    setSavedPrefs({ highContrast: true });
    rig.tick();
    const high = pips(rig);
    expect(high).toContain(WHITE);
    expect(high).not.toBe(plain);
    setSavedPrefs({ highContrast: false });
    rig.tick();
    expect(pips(rig)).toBe(plain);
  });
});
