import type { SimEvent } from '@core/index';
import type { FixedStepDriver } from '../loop/fixed-step-driver';
import type { ReplayCursor } from '../replay/cursor';
import { playbackFrame } from './arena-logic';
import { REPLAY_TICK, type TickOptions } from './arena-tick-pipeline';
import type { ArenaLaunch, PlaybackSpeed } from './launch';

/** Replay-mode control: speed, 0.5x frame parity, and the status line pushed to the replay viewer. View only. */
export class ArenaPlayback {
  private speed: PlaybackSpeed = 1;
  /** Frame parity for 0.5x playback. */
  private slowFrame = false;
  /** A step was taken since the last drawn frame. */
  private justStepped = false;

  constructor(
    private readonly cursor: ReplayCursor,
    private readonly driver: FixedStepDriver,
    private readonly playback: NonNullable<ArenaLaunch['playback']>,
    /** The Arena's tick pipeline; each verified tick goes in with the replay options (no sound, no announcer). */
    private readonly pipeline: { consume(events: readonly SimEvent[], opts: TickOptions): void },
    /** The replay is over: what a live fight stops at its end (the stage music). May be called again. */
    private readonly onEnd: () => void,
  ) {}

  /** One verified tick per call (two at 2x, one every other call at 0.5x); a finished or diverged replay holds the driver. */
  advance(): void {
    const frame = playbackFrame(this.speed, this.slowFrame);
    this.slowFrame = frame.slowFrame;
    this.play(frame.ticks);
  }

  private play(ticks: number): void {
    const cursor = this.cursor;
    for (let k = 0; k < ticks; k++) {
      const events = cursor.next();
      if (!events) break;
      this.pipeline.consume(events, REPLAY_TICK);
    }
    if (cursor.state === 'playing') return;
    this.driver.pause('ended');
    this.onEnd();
  }

  /** The draw fraction: at 0.5x one sim tick lasts two driver ticks, so the driver's own fraction would draw each move twice. */
  alpha(real: number): number {
    return this.speed === 0.5 ? ((this.slowFrame ? 1 : 0) + real) / 2 : real;
  }

  /** True for the one drawn frame after a step: the effects age in it, so sparks and numbers do not pile up while stepping. */
  get stepped(): boolean {
    return this.justStepped;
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
        this.play(1); // one tick whatever the speed: Step is for frame by frame
        this.justStepped = true;
      },
    });
  }

  report(): void {
    const { cursor, driver } = this;
    const d = cursor.divergence;
    this.justStepped = false; // the frame has been drawn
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
