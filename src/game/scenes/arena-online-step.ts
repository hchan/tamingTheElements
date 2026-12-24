import { collectCommands, type Agent, type FramePacer, type LockstepSession, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import type { Announcer } from '../a11y/announcer';
import type { PlayOnce } from '../net/play-once';
import { announceEarlyTag } from './early-tag';
import type { ArenaLaunch } from './launch';

export interface OnlineStepDeps {
  /** Display only: the view and announcer an early Tag press is told through. */
  readonly view?: RenderView | undefined;
  readonly announcer?: Announcer | undefined;
  readonly world: SimWorld;
  readonly session: LockstepSession;
  readonly agent: Agent | undefined;
  readonly pacer: FramePacer;
  /** Lockstep only: frame-advantage pacing is on. */
  readonly pacing: boolean;
  readonly playOnce: PlayOnce | undefined;
  readonly launch: ArenaLaunch | undefined;
  readonly pause: (why: 'ended') => void;
}

/** `events` is undefined when this update must end without the effects/end check (paced skip, or a stall). */
export interface OnlineStepResult {
  readonly events: readonly SimEvent[] | undefined;
  /** Undefined when paced out (the caller keeps its previous stepped flag). */
  readonly stepped: boolean | undefined;
}

/**
 * Online: only our own side is read locally; the session swaps commands with the peer and steps the shared sim itself,
 * or reports a stall (no step this call) while the peer's command is late.
 */
export function stepOnline(d: OnlineStepDeps): OnlineStepResult {
  const { session } = d;
  const side = session.side;
  const mine = collectCommands(d.world, side === 0 ? [d.agent, undefined] : [undefined, d.agent])[side];
  announceEarlyTag(d.announcer, d.view, mine, side, session.inputDelay);
  // Frame-advantage pacing (lockstep only: with rollback the advantage is the prediction lead, not a stall signal): a peer that runs ahead of its own best case skips an update now and then (the sim is unaffected).
  if (d.pacing && d.pacer.shouldSkip(session.frameAdvantage())) return { events: undefined, stepped: undefined };
  const r = session.update(mine);
  d.launch?.net?.onStatus?.(r.status, session);
  if (r.stepped) return { events: d.playOnce ? d.playOnce.fresh(r.events) : r.events, stepped: true };
  if (r.status === 'desync' || r.status === 'forfeit') d.pause('ended');
  // Rollback: the match end is only confirmed once the peer's last inputs arrive, which can happen on an update that steps
  // nothing (found by the WP 11 soak under `?netsim=`): fall through to the end check instead of never ending.
  return { events: r.status === 'ended' ? [] : undefined, stepped: false };
}
