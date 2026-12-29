import { describe, expect, it, vi } from 'vitest';
import arcade from '@fixtures/replays/arcade-1v1.replay.json';
import random from '@fixtures/replays/random-vs-random.replay.json';
import { hash, parseReplay, seedSfc32, type ReplayFile } from '@core/index';
import { FixedStepDriver, STEP_MS } from '../loop/fixed-step-driver';
import { ReplayCursor } from '../replay/cursor';
// The pipeline module pulls in the Phaser-importing feeds; the playback control never calls them here.
vi.mock('./arena-feeds', () => ({}));
import { ArenaPlayback } from './arena-playback';
import type { PlaybackControls, PlaybackSpeed, PlaybackStatus } from './launch';

/** The viewer's buttons over the real replay cursor and the real tick driver. */
function watch(replay: ReplayFile) {
  const cursor = new ReplayCursor(replay);
  let now = 0;
  const driver = new FixedStepDriver({ tick: () => { pb.advance(); }, now: () => now });
  let controls: PlaybackControls | undefined;
  let status: PlaybackStatus | undefined;
  const pb = new ArenaPlayback(cursor, driver, { replay, onStatus: (s) => { status = s; }, attach: (c) => { controls = c; } }, { consume: () => undefined }, () => undefined);
  pb.attach();
  return {
    cursor,
    controls: controls as unknown as PlaybackControls,
    frame: (ms: number) => { now += ms; driver.frame(); },
    status: (): PlaybackStatus => { pb.report(); return status as unknown as PlaybackStatus; },
  };
}

describe('watching a replay with the buttons in any order', () => {
  it.each([0.5, 1, 2] as const)('Step pauses and advances one tick at %sx', (speed: PlaybackSpeed) => {
    const t = watch(parseReplay(JSON.stringify(random)));
    t.controls.setSpeed(speed);
    for (let i = 1; i <= 5; i++) {
      t.controls.step();
      expect(t.cursor.tick).toBe(i);
      expect(t.status().paused).toBe(true);
    }
  });

  it.each([1, 2, 3, 4, 5, 6])('seed %i ends at the recorded state, as played straight through', (seed) => {
    const replay = parseReplay(JSON.stringify(seed % 2 ? random : arcade));
    const rng = seedSfc32(seed, 'replay-buttons');
    const t = watch(replay);
    for (let i = 0; i < 20000 && t.cursor.state === 'playing'; i++) {
      const before = t.cursor.tick;
      const action = rng.int(20);
      if (action === 0) t.controls.setPaused(true);
      else if (action <= 3) t.controls.setPaused(false);
      else if (action === 4) t.controls.setSpeed(rng.pick([0.5, 1, 2] as const));
      else if (action === 5) {
        t.controls.step();
        expect(t.cursor.tick).toBe(Math.min(before + 1, t.cursor.total));
      } else t.frame(rng.int(4) * STEP_MS);
    }
    t.controls.step();
    expect(t.status().state).toBe('ok');
    expect(t.cursor.tick).toBe(t.cursor.total);
    expect(hash(t.cursor.world.state)).toBe(replay.finalHash);
  });
});
