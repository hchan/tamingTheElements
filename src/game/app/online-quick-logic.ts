import { ERR_BUSY, ERR_NO_ROOM } from '../net/ws/relay-errors';
import { encodePacket, PacketFlag, type MatchSetup } from '@core/index';
import type { ArenaLaunch } from '../scenes/launch';
import type { MatchReporter } from '../net/ws/match-report';
import type { OnlineClient, OnlineEvent } from '../net/ws/online-client';
import type { OnlineArenaOptions } from './online-arena';
import { FREEZE_TEXT, netStatusText, START_WAIT_TEXT, type QuickState } from './online-quick-model';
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
  // Over: its end line stands, or (queued after Play again) the next search; a late gone or away must not replace either.
  if (state === 'ended' || state === 'queued' || e.matchId === stoppedMatch) return 'ignore';
  if (e.status === 'disconnected') return 'away';
  return e.status === 'back' ? 'back' : 'left';
}

/** What a `reconnected` frame asks for: resume quietly, join the queue again, treat our match as lost, or nothing. */
export function reconnectAction(e: ReconnectedEvent, state: QuickState, hasMatch: boolean, queueConfirmed: boolean): 'note' | 'rejoin' | 'lost' | 'none' {
  // Resumed while still searching: a join the service never confirmed (or "Play again" still holding the old match) was not heard.
  if (e.resumed) return state === 'queued' && (hasMatch || !queueConfirmed) ? 'rejoin' : 'note';
  if (state === 'queued' || state === 'connecting') return 'rejoin';
  if (state === 'ended') return 'none'; // the result screen stands; a redial must not replace it
  return hasMatch ? 'lost' : 'none'; // lost: the service dropped our match while we were away
}

/**
 * Whether an `error` frame is surfaced. Mid-match none is. Nor is "busy", the answer to a queue join, once that join is settled:
 * the queue confirmed it, or we are paired (the join crossed the start of a rematch). Nor is "no room" once paired: it answers
 * "Cancel my game" pressed just as somebody joined.
 */
export function errorShown(e: ErrorEvent, state: QuickState, queueConfirmed: boolean): boolean {
  if (e.failure.kind === 'server' && e.failure.code === ERR_BUSY && (queueConfirmed || PICKING.has(state))) return false;
  if (e.failure.kind === 'server' && e.failure.code === ERR_NO_ROOM && PICKING.has(state)) return false;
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
  readonly onDecided: NonNullable<OnlineArenaOptions['onDecided']>;
  readonly onEnd: OnlineArenaOptions['onEnd'];
  readonly onStatus: OnlineArenaOptions['onStatus'];
  readonly onStopped?: OnlineArenaOptions['onStopped'];
}): OnlineArenaOptions {
  return {
    node: p.node,
    setup: p.setup,
    side: p.slot,
    match: p.matchId,
    input: p.input,
    inputDelay: p.inputDelay,
    batchEvery: p.batchEvery,
    onDecided: p.onDecided,
    onEnd: p.onEnd,
    onStatus: p.onStatus,
    ...(p.onStopped === undefined ? {} : { onStopped: p.onStopped }),
  };
}

/** Paired, and the arena not up yet: the hero pick and the setup check. */
export const PICKING: ReadonlySet<QuickState> = new Set<QuickState>(['matched', 'waiting-pick', 'checking']);

/** A fight nobody has decided yet: leaving now is leaving it. */
export const fightOn = (state: QuickState, session: Session | undefined): boolean =>
  state === 'playing' && session?.status !== 'ended' && session?.status !== 'desync';

/**
 * Leaving now gives the fight away: the concede can reach an opponent who has started, and their device records a win, so
 * this one records the loss. Not while either link is down: then nothing says the other player gets it.
 */
export function concedes(p: {
  readonly state: QuickState;
  readonly session: Session | undefined;
  readonly peerAway: boolean;
  readonly ownLink: 'up' | 'down' | 'resumed';
}): boolean {
  const s = p.session;
  return s !== undefined && fightOn(p.state, s) && s.status !== 'forfeit' && s.stats.packetsReceived > 0 && !p.peerAway && p.ownLink === 'up';
}

/**
 * Leaving a match on purpose tells the opponent that a player left, instead of leaving them on what looks like a dropped
 * connection (the service's own "gone" notice can take a minute). A running fight is conceded (a decided one is left as it
 * is), also one whose arena is not up (still loading, or it could not start): with no session to say it, the same packet is
 * sent by hand. The protocol's PAUSE frame with the forfeit flag says it too, which the relay passes to the other player: it is
 * the only word on the hero pick, and in a fight a second one, for when the packet is lost.
 */
export function sayLeaving(p: {
  readonly state: QuickState;
  readonly session: Session | undefined;
  readonly client: OnlineClient | undefined;
  readonly current: MatchEvent | undefined;
}): void {
  let leaving = PICKING.has(p.state);
  if (fightOn(p.state, p.session)) {
    if (p.session !== undefined) p.session.forfeit();
    else if (p.current !== undefined) p.client?.transport.send(encodePacket({ match: p.current.matchId, flags: PacketFlag.forfeit, ack: 0, firstTick: 0, inputs: [], hashes: [] }));
    // A session that already ended its own way (a timeout) concedes nothing.
    leaving = p.session === undefined || p.session.forfeitReason === 'conceded';
  }
  if (leaving && p.current !== undefined) p.client?.transport.sendPause(p.current.matchId, PacketFlag.forfeit);
}

/** The opponent said they left this match from the hero pick (`sayLeaving`). */
export function leftThePick(transport: OnlineClient['transport'], matchId: number): boolean {
  const p = transport.peerPause;
  return p !== undefined && p.matchId === matchId && (p.flags & PacketFlag.forfeit) !== 0;
}

const LEFT_PAGE_KEY = 'tte.online.leftPage';
const OWED_LOSS_KEY = 'tte.online.owedLoss';

/** A page that is going away cannot finish a save: it leaves a note instead, and the next screen reads it once. */
function note(storage: Storage | undefined, key: string): void {
  try {
    storage?.setItem(key, '1');
  } catch {
    // Blocked or full storage: the page still goes, the next one says nothing.
  }
}

/** Reads a note once. */
function take(storage: Storage | undefined, key: string): boolean {
  try {
    const noted = storage?.getItem(key) === '1';
    storage?.removeItem(key);
    return noted;
  } catch {
    return false;
  }
}

/** In the tab's session storage, so the screen after a reload can say what happened. */
export const noteLeftPage = (storage: Storage | undefined): void => { note(storage, LEFT_PAGE_KEY); };
export const takeLeftPage = (storage: Storage | undefined): boolean => take(storage, LEFT_PAGE_KEY);

/** In local storage, so a loss taken by closing the tab is still recorded by the next Online screen. */
export const noteOwedLoss = (storage: Storage | undefined): void => { note(storage, OWED_LOSS_KEY); };
export const takeOwedLoss = (storage: Storage | undefined): boolean => take(storage, OWED_LOSS_KEY);

/** Updates in a row with nothing from the opponent (1 s at 50 Hz, a choice) before a stopped fight says why. */
const FREEZE_UPDATES = 50;

/**
 * The line for a fight that stands still: shown after a second, gone once the fight moves. Before anything from the opponent
 * has arrived (their arena still loading) it says it waits for them, not for the connection. `explained` is true while a known
 * cause (the opponent's link or ours dropped) already has its own line.
 */
export function createFreezeLine(p: {
  readonly view: QuickView | undefined;
  readonly explained: () => boolean;
}): (st: Parameters<typeof netStatusText>[0], sess: Session) => void {
  let run = 0;
  return (st, sess) => {
    if (st !== 'waiting') {
      run = 0;
      p.view?.unsay(FREEZE_TEXT);
      p.view?.unsay(START_WAIT_TEXT);
    } else if (++run === FREEZE_UPDATES && !p.explained()) p.view?.say(sess.stats.packetsReceived === 0 ? START_WAIT_TEXT : FREEZE_TEXT);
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
