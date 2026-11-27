import type { SimEvent } from '@core/index';
import type { FixedStepDriver } from '../loop/fixed-step-driver';
import type { ReplayCursor } from '../replay/cursor';
import { playbackFrame } from './arena-logic';
import type { ArenaLaunch, PlaybackSpeed } from './launch';

/** Replay-mode control: speed, 0.5x frame parity, and the status line pushed to the replay viewer. View only. */
export class ArenaPlayback {
  private speed: PlaybackSpeed = 1;
  /** Frame parity for 0.5x playback. */
  private slowFrame = false;

  constructor(
    private readonly cursor: ReplayCursor,
    private readonly driver: FixedStepDriver,
    private readonly playback: NonNullable<ArenaLaunch['playback']>,
    /** Feeds one verified tick's events to the effects (the Arena's replay feed). */
    private readonly feed: (events: readonly SimEvent[]) => void,
  ) {}

  /** One verified tick per call (two at 2x); a finished or diverged replay holds the driver. */
  advance(): void {
    const cursor = this.cursor;
    const frame = playbackFrame(this.speed, this.slowFrame);
    this.slowFrame = frame.slowFrame;
    for (let k = 0; k < frame.ticks; k++) {
      const events = cursor.next();
      if (!events) break;
      this.feed(events);
    }
    if (cursor.state !== 'playing') this.driver.pause('ended');
  }

  attach(): void {
    const { cursor, driver } = this;
    this.playback.attach({
      setSpeed: (s) => {
        this.speed = s;
      },
      setPaused: (p) => {
        if (cursor.state !== 'playing') return;
        if (p) driver.pause('replay');
        else driver.resume('replay');
      },
      step: () => {
        driver.pause('replay');
        this.advance();
      },
    });
  }

  report(): void {
    const { cursor, driver } = this;
    const d = cursor.divergence;
    this.playback.onStatus({
      tick: cursor.tick,
      total: cursor.total,
      state: cursor.state,
      paused: driver.isPaused,
      speed: this.speed,
      ...(d ? { divergentTick: d.tick } : {}),
    });
  }
}
