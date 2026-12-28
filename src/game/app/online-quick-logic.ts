import { ERR_BUSY } from '../net/ws/relay-errors';
import type { MatchSetup } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';
import type { MatchReporter } from '../net/ws/match-report';
import type { OnlineClient, OnlineEvent } from '../net/ws/online-client';
import type { OnlineArenaOptions } from './online-arena';
import { FREEZE_TEXT, netStatusText, type QuickState } from './online-quick-model';
import type { QuickDeps } from './online-quick-deps';
import type { QuickView } from './online-quick-view';

/** Pure decisions and small helpers of the quick-match screen (docs/ONLINE-CLIENT.md "Screen"); state stays in online-quick.ts. */

/** The slice of a session `onStatus` reports (the same one the desync report is built from). */
export type Session = Parameters<NonNullable<NonNullable<ArenaLaunch['net']>['onStatus']>>[1];
export type MatchEvent = Extract<OnlineEvent, { t: 'match' }>;

/** Poll period of the setup handshake. */
export const TICK_MS = 50;
export const LINK_MS = 1000;

type PeerEvent = Extract<OnlineEvent, { t: 'peer' }>;
type ReconnectedEvent = Extract<OnlineEvent, { t: 'reconnected' }>;
type ErrorEvent = Extract<OnlineEvent, { t: 'error' }>;

/** What a `peer` frame does to the screen: nothing, the opponent is away, is back, or has left for good. */
export function peerAction(e: PeerEvent, current: MatchEvent | undefined, state: QuickState, stoppedMatch: number): 'ignore' | 'away' | 'back' | 'left' {
  if (current === undefined || e.matchId !== current.matchId) return 'ignore';
  if (state === 'ended' || e.matchId === stoppedMatch) return 'ignore'; // the match is over and its end line stands (a late gone or away must not replace it)
  if (e.status === 'disconnected') return 'away';
  return e.status === 'back' ? 'back' : 'left';
}

/** What a `reconnected` frame asks for: resume quietly, join the queue again, treat our match as lost, or nothing. */
export function reconnectAction(e: ReconnectedEvent, state: QuickState, hasMatch: boolean): 'note' | 'rejoin' | 'lost' | 'none' {
  if (e.resumed) return 'note';
  if (state === 'queued' || state === 'connecting') return 'rejoin';
  if (state === 'ended') return 'none'; // the result screen stands; a redial must not replace it
  return hasMatch ? 'lost' : 'none'; // lost: the service dropped our match while we were away
}

/** Whether an `error` frame is surfaced: a duplicate-queue answer after the queue was confirmed, or any error mid-match, is not. */
export function errorShown(e: ErrorEvent, state: QuickState, queueConfirmed: boolean): boolean {
  if (e.failure.kind === 'server' && e.failure.code === ERR_BUSY && queueConfirmed) return false;
  return state !== 'playing';
}

/** The status line, end state and report button a session status produces; the caller applies the returned flags to its own state. */
export function applyArenaStatus(p: {
  readonly st: Parameters<typeof netStatusText>[0];
  readonly sess: Session;
  readonly rep: MatchReporter;
  readonly matchId: number;
  readonly view: QuickView | undefined;
  readonly set: (s: QuickState, text?: string) => void;
}): { readonly stopped: boolean } {
  const { st, sess, rep, view } = p;
  if (st === 'forfeit') rep.finishForfeit(sess);
  const stopped = st === 'forfeit' || st === 'desync';
  const t = netStatusText(st, sess.forfeitReason);
  if (t !== undefined && stopped) p.set('ended', t); // a stopped match is over: Play again and Back, like a finished one
  else if (t !== undefined) view?.say(t);
  else if (st === 'running' || st === 'waiting') view?.unsay(netStatusText('remote-paused', undefined) ?? ''); // they are back
  if (st === 'desync') view?.reportButton(true);
  return { stopped };
}

/** The launch options of the online arena for one match; the end and status callbacks stay with the screen that owns the state. */
export function arenaOptions(p: {
  readonly node: HTMLElement;
  readonly setup: MatchSetup;
  readonly slot: 0 | 1;
  readonly matchId: number;
  readonly input: OnlineClient['transport'];
  readonly inputDelay: number;
  readonly batchEvery: number;
  readonly onEnd: OnlineArenaOptions['onEnd'];
  readonly onStatus: OnlineArenaOptions['onStatus'];
}): OnlineArenaOptions {
  return {
    node: p.node,
    setup: p.setup,
    side: p.slot,
    match: p.matchId,
    input: p.input,
    inputDelay: p.inputDelay,
    batchEvery: p.batchEvery,
    onEnd: p.onEnd,
    onStatus: p.onStatus,
  };
}

/**
 * Leaving a running match on purpose concedes it, so the opponent hears that a player left instead of waiting on what looks
 * like a dropped connection (the service's own "gone" notice can take a minute). A decided match is left as it is.
 */
export function concede(state: QuickState, session: Session | undefined): void {
  if (state !== 'playing' || session === undefined) return;
  if (session.status !== 'ended' && session.status !== 'desync') session.forfeit();
}

/** Updates in a row with nothing from the opponent (1 s at 50 Hz, a choice) before a stopped fight says why. */
const FREEZE_UPDATES = 50;

/**
 * The line for a fight that stands still: shown after a second, gone once the fight moves. `explained` is true while a known
 * cause (the opponent's link or ours dropped) already has its own line.
 */
export function createFreezeLine(p: {
  readonly view: QuickView | undefined;
  readonly explained: () => boolean;
}): (st: Parameters<typeof netStatusText>[0]) => void {
  let run = 0;
  return (st) => {
    if (st !== 'waiting') {
      run = 0;
      p.view?.unsay(FREEZE_TEXT);
    } else if (++run === FREEZE_UPDATES && !p.explained()) p.view?.say(FREEZE_TEXT);
  };
}

/** Repaint the link-quality line every LINK_MS while `alive()`; `keep` receives each pending timer canceller. */
export function startLinkRefresh(p: {
  readonly after: QuickDeps['after'];
  readonly alive: () => boolean;
  readonly paint: () => void;
  readonly keep: (cancel: () => void) => void;
}): void {
  const refresh = (): void => {
    if (!p.alive()) return;
    p.paint();
    p.keep(p.after(LINK_MS, refresh));
  };
  refresh();
}
