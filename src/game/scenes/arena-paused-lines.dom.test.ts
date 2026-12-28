// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Stub only what the Arena and its modules touch at import time.
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events: {} }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});

import { Announcer } from '../a11y/announcer';
import { Arena } from './Arena';

/** An Arena with only what `update` touches, its game held; `open` says the player's pause dialog is up. */
function stopped(announcer: Announcer, open: () => boolean): Arena {
  const nothing = (): void => undefined;
  const pool = { begin: nothing, end: nothing };
  const view = { tick: 100, arcade: () => undefined, forEachCharacter: nothing, forEachProjectile: nothing, heroElement: () => 'fire', actionBar: () => undefined };
  const arena = new Arena();
  Object.assign(arena, {
    driver: { frame: () => 0, isPaused: true, isPausedFor: (reason: string) => reason === 'user' },
    pauseDialog: { get isOpen(): boolean { return open(); } },
    view,
    pool,
    projPool: pool,
    game: { loop: { now: 0, delta: 16 } },
    draw: { samplePos: nothing, comboActive: [], smooth: { begin: nothing }, drawCharacter: nothing, drawProjectile: nothing, drawMelee: nothing },
    announcer,
  });
  return arena;
}

describe('lines waiting when the player pauses', () => {
  it('are not read over the pause dialog, and are read after it closes', () => {
    let now = 0;
    let paused = true;
    const said: string[] = [];
    const announcer = new Announcer((text) => void said.push(text), () => now);
    announcer.say({ key: 'a', text: 'You charged.', important: false });
    announcer.say({ key: 'b', text: 'Super ready.', important: false });
    const arena = stopped(announcer, () => paused);
    now = 5000;
    arena.update();
    expect(said).toEqual(['You charged.']);
    paused = false;
    arena.update();
    expect(said).toEqual(['You charged.', 'Super ready.']);
  });

  it('are read while the fight is held with no dialog up (stepped by hand)', () => {
    let now = 0;
    const said: string[] = [];
    const announcer = new Announcer((text) => void said.push(text), () => now);
    announcer.say({ key: 'a', text: 'Dusk: Earth favoured.', important: false });
    announcer.say({ key: 'b', text: 'You charged.', important: false });
    now = 5000;
    stopped(announcer, () => false).update();
    expect(said).toEqual(['Dusk: Earth favoured.', 'You charged.']);
  });
});
