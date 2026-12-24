import { collectCommands, type Agent, type FramePacer, type LockstepSession, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import type { Announcer } from '../a11y/announcer';
import { SWAP_MASK } from '../input/keyboard-agent';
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
 * Tag bits a session has not taken yet. `update` drops the command when its tick is already stamped (the update after a
 * stall), and the keyboard sends a Tag once per press, so without this the press is lost.
 */
const unsent = new WeakMap<LockstepSession, number>();

/**
 * Online: only our own side is read locally; the session swaps commands with the peer and steps the shared sim itself,
 * or reports a stall (no step this call) while the peer's command is late.
 */
export function stepOnline(d: OnlineStepDeps): OnlineStepResult {
  const { session } = d;
  const side = session.side;
  const pressed = collectCommands(d.world, side === 0 ? [d.agent, undefined] : [undefined, d.agent])[side];
  announceEarlyTag(d.announcer, d.view, pressed, side, session.inputDelay);
  const held = unsent.get(session);
  const mine = held ? pressed | held : pressed;
  // Frame-advantage pacing (lockstep only: with rollback the advantage is the prediction lead, not a stall signal): a peer that runs ahead of its own best case skips an update now and then (the sim is unaffected).
  if (d.pacing && d.pacer.shouldSkip(session.frameAdvantage())) return { events: undefined, stepped: undefined };
  const r = session.update(mine);
  unsent.set(session, r.inputAccepted ? 0 : mine & SWAP_MASK);
  d.launch?.net?.onStatus?.(r.status, session);
  if (r.stepped) return { events: d.playOnce ? d.playOnce.fresh(r.events) : r.events, stepped: true };
  if (r.status === 'desync' || r.status === 'forfeit') d.pause('ended');
  // Rollback: the match end is only confirmed once the peer's last inputs arrive, which can happen on an update that steps
  // nothing (found by the WP 11 soak under `?netsim=`): fall through to the end check instead of never ending.
  return { events: r.status === 'ended' ? [] : undefined, stepped: false };
}
