import { Cmd, collectCommands, type Agent, type FramePacer, type LockstepSession, type RenderView, type SimEvent, type SimWorld } from '@core/index';
import type { Announcer } from '../a11y/announcer';
import { createAimedPresses, type AimedPresses } from '../input/press-queue';
import type { PlayOnce } from '../net/play-once';
import type { PartFaults } from './arena-faults';
import { announceEarlyTag } from './early-tag';
import type { ArenaLaunch } from './launch';

export interface OnlineStepDeps {
  /** Keeps a broken word or panel from stopping this side of a shared fight. */
  readonly faults?: PartFaults;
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

const unguarded = (_part: string, work: () => void): void => { work(); };

/** `events` is undefined when this update must end without the effects/end check (paced skip, or a stall). */
export interface OnlineStepResult {
  readonly events: readonly SimEvent[] | undefined;
  /** Undefined when paced out (the caller keeps its previous stepped flag). */
  readonly stepped: boolean | undefined;
}

const MOVES = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

/**
 * What a session has not taken yet. `update` drops the command when its tick is already stamped (while it waits for the
 * peer, and on the update after), and the pacer leaves updates out, so a Tag, or a tap released before the next update
 * (guard feint, spell), would be lost. Presses are owed until a command is taken, and two stay two, never one long hold.
 * Movement alone is not kept; the direction that went with a kept press is, because it picks the move (Down + Cleanse is
 * the partner's).
 */
const unsent = new WeakMap<LockstepSession, AimedPresses>();

function owedBy(session: LockstepSession): AimedPresses {
  let owed = unsent.get(session);
  if (!owed) unsent.set(session, (owed = createAimedPresses(MOVES)));
  return owed;
}

/**
 * Online: only our own side is read locally; the session swaps commands with the peer and steps the shared sim itself,
 * or reports a stall (no step this call) while the peer's command is late.
 */
export function stepOnline(d: OnlineStepDeps): OnlineStepResult {
  const { session } = d;
  const side = session.side;
  const pressed = collectCommands(d.world, side === 0 ? [d.agent, undefined] : [undefined, d.agent])[side];
  const part = d.faults?.run ?? unguarded;
  part('the spoken lines', () => { announceEarlyTag(d.announcer, d.view, pressed, side, session.inputDelay); });
  const owed = owedBy(session);
  const mine = owed.next(pressed);
  // Frame-advantage pacing (lockstep only: with rollback the advantage is the prediction lead, not a stall signal): a peer that runs ahead of its own best case skips an update now and then (the sim is unaffected).
  if (d.pacing && d.pacer.shouldSkip(session.frameAdvantage())) return { events: undefined, stepped: undefined };
  const r = session.update(mine);
  if (r.inputAccepted) owed.sent();
  // A link that is over must not go unsaid: a throw there stays with the game's own guard.
  const told = r.status === 'ended' || r.status === 'desync' || r.status === 'forfeit' ? unguarded : part;
  told('the connection line', () => { d.launch?.net?.onStatus?.(r.status, session); });
  const events = d.playOnce ? d.playOnce.fresh(r.events, r.retracted) : r.events;
  if (r.stepped) return { events, stepped: true };
  if (r.status === 'desync' || r.status === 'forfeit') {
    d.pause('ended');
    return { events: undefined, stepped: false };
  }
  // Rollback: a correction can surface events on an update that steps nothing (the match ended on a predicted tick).
  if (events.length > 0) return { events, stepped: false };
  // Rollback: the match end is only confirmed once the peer's last inputs arrive, which can happen on an update that steps
  // nothing (found by the WP 11 soak under `?netsim=`): fall through to the end check instead of never ending.
  return { events: r.status === 'ended' ? [] : undefined, stepped: false };
}
