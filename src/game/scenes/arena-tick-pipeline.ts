import type { RenderView, SimEvent, SimWorld } from '@core/index';
import { CastDetector } from '../audio/cast-sounds';
import type { ArenaAudio } from '../audio/arena-audio';
import type { Announcer } from '../a11y/announcer';
import type { EventFx } from '../fx/event-fx';
import type { MotionSmoother } from '../fx/ability-motion-view';
import type { CcDrTracker } from '../hud/cc-dr-tracker';
import type { BenchSupportFeed } from '../hud/bench-support-feed';
import { BenchSupportStep } from '../hud/bench-support-wiring';
import { cueEventsFor } from '../platform/local-side';
import { PartFaults } from './arena-faults';
import { announceEvents, feedCcDr, feedCleanse, feedMotion, playCasts } from './arena-feeds';
import type { SwapFeedback } from './swap-feedback';

type EventSink = (events: readonly SimEvent[]) => void;

/** What the tick fan-out reads from the Arena (getters, so lazily mounted and torn-down feeds are seen fresh on every call). */
export interface TickPipelineHost {
  view: () => RenderView | undefined;
  world: () => SimWorld | undefined;
  fx: () => EventFx | undefined;
  cleanseFx: () => EventSink | undefined;
  swapNotice: () => SwapFeedback | undefined;
  /** The local lockstep side (online guest is 1); absent means 0. */
  side?: () => 0 | 1;
  /** Two players at one screen; absent means no. */
  localTwo?: () => boolean;
  audio: () => ArenaAudio | undefined;
  announcer: () => Announcer | undefined;
  rounds: () => EventSink | undefined;
  terrain: () => EventSink | undefined;
  poses: () => EventSink | undefined;
  ccFeed: () => EventSink | undefined;
  gemFx: () => EventSink | undefined;
  trapFx: () => EventSink | undefined;
  ccDr: () => CcDrTracker | undefined;
  motion: () => MotionSmoother | undefined;
  benchSupport: () => BenchSupportFeed | undefined;
}

export interface TickOptions {
  /** Live play: audio, cast sounds, announcer and the cleanse cue. Replay: effects only. */
  readonly sound: boolean;
}

export const LIVE_TICK: TickOptions = Object.freeze({ sound: true });
export const REPLAY_TICK: TickOptions = Object.freeze({ sound: false });

/** Fans one tick's sim events out to the view feeds in a fixed order. View only; the match end check stays in the Arena. */
export class TickPipeline {
  /** Kept for the whole Arena (it remembers the previous cast frame), not rebuilt per match. */
  private readonly casts = new CastDetector();

  /** Remembers the bench order before each step so same-tick swaps resolve to the slot the hero held when the event fired. */
  private readonly bench = new BenchSupportStep();

  /** The fight's broken parts: each feed below runs through it, and so does the Arena's own frame. */
  readonly faults = new PartFaults();

  constructor(private readonly host: TickPipelineHost) {}

  /** Order is load-bearing: fx, cleanse, audio, casts, announce, rounds, terrain, poses, ccFeed, gemFx, trapFx, ccDr, motion, benchSupport. No early return on `[]`. */
  consume(events: readonly SimEvent[], opts: TickOptions): void {
    const h = this.host;
    const part = this.faults.run;
    part('the effects', () => { h.fx()?.consume(events); });
    const side = h.side?.() ?? 0;
    part('the cleanse cue', () => { feedCleanse(h.view(), events, opts.sound, h.cleanseFx(), h.swapNotice(), side); });
    if (opts.sound) {
      // The match end cue is picked by winner 0, so the audio hears the events from the local side (two players: either wins).
      const localTwo = h.localTwo?.() ?? false;
      part('the sounds', () => { h.audio()?.audio.consume(cueEventsFor(events, side, localTwo)); });
      part('the cast sounds', () => { playCasts(this.casts, h.audio(), h.view(), events); });
      part('the spoken lines', () => { announceEvents(h.announcer(), h.world(), events, side, localTwo); });
    }
    part('the round banners', () => { h.rounds()?.(events); });
    part('the ground', () => { h.terrain()?.(events); });
    part('the hero poses', () => { h.poses()?.(events); });
    part('the control feed', () => { h.ccFeed()?.(events); });
    part('the gem effects', () => { h.gemFx()?.(events); });
    part('the trap effects', () => { h.trapFx()?.(events); });
    part('the control meter', () => { feedCcDr(h.ccDr(), events); });
    part('the move animation', () => { feedMotion(h.motion(), events); });
    part('the partner call meter', () => { this.bench.feed(h.benchSupport(), h.view(), events); });
  }
}
