import { describe, expect, it, vi } from 'vitest';
import type { SimEvent } from '@core/index';
import type { FixedStepDriver } from '../loop/fixed-step-driver';
import type { ReplayCursor } from '../replay/cursor';
// The pipeline module pulls in the Phaser-importing feeds; the playback control never calls them here.
vi.mock('./arena-feeds', () => ({}));
import { ArenaPlayback } from './arena-playback';
import type { PlaybackControls, PlaybackStatus } from './launch';

function setup(opts: { frames?: number; divergeAt?: number } = {}) {
  const frames = opts.frames ?? 10;
  let tick = 0;
  const cur = {
    get state() {
      if (opts.divergeAt !== undefined && tick >= opts.divergeAt) return 'diverged';
      return tick >= frames ? 'ok' : 'playing';
    },
    get tick() {
      return tick;
    },
    total: frames,
    get divergence() {
      return opts.divergeAt !== undefined && tick >= opts.divergeAt ? { tick: opts.divergeAt } : undefined;
    },
    next() {
      if (cur.state !== 'playing') return undefined;
      tick++;
      return [] as readonly SimEvent[];
    },
  };
  const pauses: string[] = [];
  let paused = false;
  const driver = {
    pause: (r: string) => {
      paused = true;
      pauses.push(`pause:${r}`);
    },
    resume: (r: string) => {
      paused = false;
      pauses.push(`resume:${r}`);
    },
    get isPaused() {
      return paused;
    },
  };
  const fed: number[] = [];
  const statuses: PlaybackStatus[] = [];
  let controls: PlaybackControls | undefined;
  const ended = vi.fn();
  const pb = new ArenaPlayback(
    cur as unknown as ReplayCursor,
    driver as unknown as FixedStepDriver,
    { replay: {} as never, onStatus: (s) => statuses.push(s), attach: (c) => (controls = c) },
    { consume: () => { fed.push(tick); } },
    ended,
  );
  pb.attach();
  return { pb, controls: (): PlaybackControls => {
      if (!controls) throw new Error('not attached');
      return controls;
    }, fed, pauses, statuses, ended };
}

describe('ArenaPlayback', () => {
  it('advances one tick per call at 1x and two at 2x', () => {
    const t = setup();
    t.pb.advance();
    expect(t.fed).toEqual([1]);
    t.controls().setSpeed(2);
    t.pb.advance();
    expect(t.fed).toEqual([1, 2, 3]);
  });

  it('runs a tick every other frame at 0.5x', () => {
    const t = setup();
    t.controls().setSpeed(0.5);
    t.pb.advance();
    t.pb.advance();
    t.pb.advance();
    t.pb.advance();
    expect(t.fed.length).toBe(2);
  });

  it('pauses the driver with the ended reason once the replay finishes', () => {
    const t = setup({ frames: 1 });
    t.pb.advance();
    expect(t.pauses).toEqual(['pause:ended']);
  });

  it('step pauses for replay then advances one tick; setPaused toggles while playing', () => {
    const t = setup();
    t.controls().setPaused(true);
    t.controls().setPaused(false);
    t.controls().step();
    expect(t.pauses).toEqual(['pause:replay', 'resume:replay', 'pause:replay']);
    expect(t.fed).toEqual([1]);
  });

  it('ignores setPaused once the replay is no longer playing', () => {
    const t = setup({ frames: 1 });
    t.pb.advance();
    t.pauses.length = 0;
    t.controls().setPaused(false);
    expect(t.pauses).toEqual([]);
  });

  it('reports status with divergentTick only when diverged', () => {
    const ok = setup();
    ok.pb.advance();
    ok.pb.report();
    expect(ok.statuses[0]).toEqual({ tick: 1, total: 10, state: 'playing', paused: false, speed: 1 });
    const bad = setup({ divergeAt: 2 });
    bad.pb.advance();
    bad.pb.advance();
    bad.pb.report();
    expect(bad.statuses[0]).toMatchObject({ state: 'diverged', divergentTick: 2, paused: true });
  });
});

describe('the end of a watched replay', () => {
  it.each([{ frames: 3 }, { frames: 10, divergeAt: 3 }])('is told once the replay stops, not before (%o)', (opts) => {
    const { pb, ended } = setup(opts);
    pb.advance();
    pb.advance();
    expect(ended).not.toHaveBeenCalled();
    pb.advance();
    expect(ended).toHaveBeenCalled();
  });
});
