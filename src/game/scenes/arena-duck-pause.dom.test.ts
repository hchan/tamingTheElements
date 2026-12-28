// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { SimEventKind } from '@core/index';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import { Arena } from './Arena';
import { ev, setup } from '../audio/arcade-audio-testkit';
import { DUCK_GAIN, DUCK_MS } from '../audio/audio-manager';
import { KO_CUT_MS } from '../audio/arcade-cues';

/** An Arena with only what `update` touches, its game paused: no sim tick, so no events reach the sound. */
function pausedArena(audio: unknown): Arena {
  const nothing = (): void => undefined;
  const pool = { begin: nothing, end: nothing };
  const view = { tick: 100, arcade: () => undefined, forEachCharacter: nothing, forEachProjectile: nothing, heroElement: () => 'fire', actionBar: () => undefined };
  const arena = new Arena();
  Object.assign(arena, {
    driver: { frame: () => 0, isPaused: true, isPausedFor: () => true },
    view,
    pool,
    projPool: pool,
    game: { loop: { now: 0, delta: 16 } },
    draw: { samplePos: nothing, comboActive: [], smooth: { begin: nothing }, drawCharacter: nothing, drawProjectile: nothing, drawMelee: nothing },
    audio: { audio },
  });
  return arena;
}

describe('a music duck or KO cut in force when the game pauses', () => {
  it('runs out in real time: the Arena restores the music while paused', () => {
    const s = setup();
    const arena = pausedArena(s.audio);
    const music = (): number => s.audio.buses.music.gain.value;
    s.audio.consume([ev(SimEventKind.ko, { team: 1 }, 100)]);
    arena.update();
    expect(music(), 'the cut holds on the first paused frames').toBe(0);
    s.ctx.currentTime = (KO_CUT_MS + 10) / 1000;
    arena.update();
    expect(music(), 'then ducked').toBe(DUCK_GAIN);
    s.ctx.currentTime = (DUCK_MS + 10) / 1000;
    arena.update();
    expect(music(), 'then back, still paused').toBe(1);
    s.dispose();
  });
});
