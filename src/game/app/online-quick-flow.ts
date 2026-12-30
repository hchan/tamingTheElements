import type { MatchSetup } from '@core/index';
import { wireMatchEndMontage } from './vs-montage-wire';
import { linkLine } from '../net/link-quality';
import { ERR_BUSY } from '../net/ws/relay-errors';
import { ACK_STATUS, MatchReporter } from '../net/ws/match-report';
import { END_DETAIL, type MatchEndRecord } from '../net/match-end';
import type { OnlineClient, OnlineEvent, OnlineFailure } from '../net/ws/online-client';
import { destroyGame } from './game-handle';
import { showRankRow } from './online-ladder';
import { launchOnlineArena, type OnlineArena } from './online-arena';
import {
  ARENA_START_FAIL_TEXT, checkMatch, endText, GATEWAY_NOTICE_TEXT, OPPONENT_AWAY_TEXT, OPPONENT_LEFT_TEXT, reconnectText, RESULT_DISAGREE_TEXT, waitText,
  type restStore, type QuickState,
} from './online-quick-model';
import type { QuickDeps } from './online-quick-deps';
import { applyArenaStatus, arenaOptions, concedes, createFreezeLine, errorShown, leftThePick, peerAction, PICKING, reconnectAction, sayLeaving, startLinkRefresh, type MatchEvent, type Session } from './online-quick-logic';
import type { createQuickRematch } from './online-quick-rematch';
import type { OnlineChat } from './online-chat';
import type { QuickView } from './online-quick-view';

/** What the match flow needs from the Online screen (QuickScreen implements it); the flow itself holds no state. */
export interface QuickHost {
  gen: number;
  state: QuickState;
  base: string;
  stoppedMatch: number;
  /** The match whose opponent the service gave up on: it has no result of theirs to compare ours with. */
  goneMatch: number;
  client: OnlineClient | undefined;
  connected: boolean;
  queueConfirmed: boolean;
  readonly queueNote: string;
  dropPending: boolean;
  restAfter: boolean;
  peerAway: boolean;
  /** Set when we rejoined with the opponent marked away: their 'back' may have gone to our dead socket, so a packet past this count says it. */
  awayHeard: number | undefined;
  /** Our own link: 'resumed' is back on the match with no input from the opponent seen yet. */
  ownLink: 'up' | 'down' | 'resumed';
  current: MatchEvent | undefined;
  setup: MatchSetup | undefined;
  side: 0 | 1;
  arena: OnlineArena | undefined;
  session: Session | undefined;
  reporter: MatchReporter | undefined;
  lastEnd: MatchEndRecord | undefined;
  linkTimer: (() => void) | undefined;
  chat: OnlineChat | undefined;
  view: QuickView | undefined;
  store: ReturnType<typeof restStore>;
  rematch: ReturnType<typeof createQuickRematch>;
  /** Cancels and clears the match-end montage on the heading. */
  offMontage: (() => void) | undefined;
  readonly deps: QuickDeps;
  readonly set: (s: QuickState, text?: string) => void;
  dropMatch(): void;
  closeClient(): void;
  onMatch(e: MatchEvent, g: number, sameOpponent: boolean): void;
  searchAnew(): void;
  failWith(f: OnlineFailure): void;
  showRest(): void;
  rank(g: number, m: MatchEvent, winner: number | null): void;
}

/** Plays the match-end montage on the result heading (no art); `h.offMontage` stops it and clears its marks. */
export function playEndMontage(h: QuickHost, winner: number, s: MatchSetup): void {
  h.offMontage?.();
  const node = h.view?.root.querySelector<HTMLElement>('h1');
  if (!node) return;
  const tone = winner < 0 ? 'draw' : winner === h.side ? 'win' : 'lose';
  const hero = winner < 0 ? undefined : (winner === 0 ? s.p1 : s.p2)[0]?.character;
  const cancel = wireMatchEndMontage(node, tone, hero);
  h.offMontage = () => {
    cancel();
    for (const c of Array.from(node.classList)) if (c.startsWith('montage-step-')) node.classList.remove(c);
    for (const a of Array.from(node.attributes)) if (a.name.startsWith('data-montage-')) node.removeAttribute(a.name);
  };
}

/** A fight that cannot go on here: as for any other leave, the opponent is told now, and no late news from this socket replaces our words. */
function leaveBrokenMatch(h: QuickHost): void {
  sayLeaving(h);
  h.closeClient();
  h.dropMatch();
}

/** Start the lockstep arena for the match on screen; `g` is the screen generation it was started in. */
export async function startQuickArena(h: QuickHost, g: number, s: MatchSetup | undefined): Promise<void> {
  const c = h.client;
  const m = h.current;
  const ok = m === undefined ? undefined : checkMatch(m, h.deps.simVersion);
  if (s === undefined || c === undefined || m === undefined || ok === undefined || !ok.ok) return;
  h.setup = s;
  h.side = ok.slot;
  const rep = new MatchReporter(c.transport, m.matchId, h.deps.now);
  h.reporter = rep;
  h.lastEnd = undefined;
  h.set('playing', '');
  showRankRow(h.view?.root ?? document.body, null);
  h.view?.fail('');
  const freeze = createFreezeLine({ view: h.view, explained: () => h.peerAway || h.ownLink !== 'up' });
  const opts = arenaOptions({
    node: h.view?.root ?? document.body,
    setup: s,
    slot: ok.slot,
    matchId: m.matchId,
    input: c.transport,
    inputDelay: ok.inputDelay,
    batchEvery: ok.batchEvery,
    // Recorded at the knockout: a player who leaves in the beat before the result screen still has this result.
    onDecided: (end) => {
      if (g === h.gen && h.current === m) h.rank(g, m, end.winner);
    },
    onEnd: (end) => {
      if (g !== h.gen || h.current !== m) return;
      if (h.session !== undefined) rep.finish(h.session, end.winner);
      h.rank(g, m, end.winner);
      // The finished arena stays up (its session keeps answering the opponent) until the next match or the screen closes.
      if (h.restAfter) {
        h.restAfter = false;
        h.showRest();
        return;
      }
      h.set('ended', endText(end.winner, h.side, end.rounds));
      playEndMontage(h, end.winner, s);
      h.rematch.arm(c);
    },
    onStatus: (st, sess) => {
      if (g !== h.gen || h.current !== m) return;
      const first = h.session === undefined;
      h.session = sess;
      if (h.peerAway && h.awayHeard !== undefined && sess.stats.packetsReceived > h.awayHeard) peerBack(h);
      if (first && (h.peerAway || h.ownLink !== 'up')) sess.setPeerAway(true);
      else if (h.ownLink === 'resumed' && st === 'running') {
        h.ownLink = 'up';
        sess.setPeerAway(h.peerAway);
      }
      rep.update(sess);
      freeze(st, sess);
      // Our own concede is the leaving screen's to record: a page the browser keeps and shows again would count it twice.
      // Heard nothing from them: the fight never ran on the other side, so the no-winner timeout is no draw.
      if (st === 'forfeit' && sess.forfeitReason !== 'conceded' && sess.stats.packetsReceived > 0) h.rank(g, m, sess.winner);
      if (applyArenaStatus({ st, sess, rep, matchId: m.matchId, view: h.view, set: h.set }).stopped) h.stoppedMatch = m.matchId;
    },
    onStopped: () => {
      if (g !== h.gen || h.current !== m) return;
      // As pressing Back would: a fight the opponent's device now wins is this one's loss.
      if (concedes(h)) h.rank(g, m, 1 - h.side);
      leaveBrokenMatch(h);
      h.set('failed', ''); // the error screen has replaced this one's content, with its own words and way back
    },
  });
  let a: OnlineArena;
  try {
    a = await launchOnlineArena(opts);
  } catch (e) {
    // The game chunk failed to load or Phaser refused to start: without this the screen would sit on 'playing' with no message.
    console.error('the match could not start', e);
    if (g !== h.gen || h.current !== m) return;
    leaveBrokenMatch(h);
    h.view?.fail(ARENA_START_FAIL_TEXT);
    h.set('failed', ARENA_START_FAIL_TEXT);
    return;
  }
  if (g !== h.gen || h.current !== m) {
    destroyGame(a.game, a.holder);
    return;
  }
  h.arena = a;
  startLinkRefresh({
    after: h.deps.after,
    alive: () => g === h.gen && h.arena === a,
    paint: () => { h.view?.link(linkLine(c.rttMs(), h.session?.stats)); },
    keep: (stop) => { h.linkTimer = stop; },
  });
}

/** The opponent has left this match for good: the screen ends it. */
export function opponentLeft(h: QuickHost): void {
  h.reporter?.left(h.session?.simTick ?? 0);
  h.dropMatch();
  h.set('ended', OPPONENT_LEFT_TEXT);
}

/** Our own dropped-link line comes down; an opponent still away keeps theirs. */
export function sayResumed(h: QuickHost): void {
  h.view?.say(h.peerAway && h.state === 'playing' ? OPPONENT_AWAY_TEXT : h.base);
}

/** The opponent's input arrived although no notice said they are back. */
function peerBack(h: QuickHost): void {
  h.awayHeard = undefined;
  h.peerAway = false;
  h.session?.setPeerAway(false);
  h.chat?.peerAway(false);
  h.view?.unsay(OPPONENT_AWAY_TEXT);
}

/** Their leaving word is in, and no fight of theirs ever reached us (a concede packet is the session's to read). */
function quitBeforeFight(h: QuickHost, matchId: number): boolean {
  const t = h.client?.transport;
  return h.state === 'playing' && t !== undefined && !t.peerConceded && (h.session?.stats.packetsReceived ?? 0) === 0 && leftThePick(t, matchId);
}

/** The opponent's link state changed: show away/back, or end the match when they left. */
function applyPeer(h: QuickHost, e: Extract<OnlineEvent, { t: 'peer' }>): void {
  const act = peerAction(e, h.current, h.state, h.stoppedMatch);
  if (act === 'ignore') return;
  h.chat?.peerAway(e.status !== 'back');
  // Their concede is here but the fight has not run since (a tab in the background): the session reads it and ends it as theirs.
  if (act === 'left' && h.state === 'playing' && h.client?.transport.peerConceded === true) return;
  // They left from the hero pick or the setup check while our arena was already up: that is no dropped connection to wait out.
  if (act === 'away' && quitBeforeFight(h, e.matchId)) {
    opponentLeft(h);
    h.closeClient(); // as on the hero pick: the service still holds the match and calls a join on this socket busy
  } else if (act === 'away') {
    h.awayHeard = undefined;
    h.peerAway = true;
    h.session?.setPeerAway(true);
    h.view?.say(OPPONENT_AWAY_TEXT);
  } else if (act === 'back') {
    h.peerAway = false;
    h.session?.setPeerAway(false);
    h.view?.say(h.base);
  } else opponentLeft(h);
}

/** How long the service's trouble notice stays up in a fight. */
export const GATEWAY_NOTICE_MS = 6000;

/** One relay event for the screen (ignored when `g` or `c` is stale). */
export function handleQuickEvent(h: QuickHost, e: OnlineEvent, c: OnlineClient, g: number): void {
  if (g !== h.gen || c !== h.client) return;
  switch (e.t) {
    case 'queue':
      h.queueConfirmed = true;
      if (h.dropPending) h.dropMatch(); // The deferred queue frame went out: the old match is over.
      if (h.state === 'queued') h.set('queued', h.queueNote + waitText(e.waitingSec));
      break;
    case 'match': {
      let sameOpponent = false;
      if (!e.resumed && e.matchId !== h.current?.matchId) { // a resumed or duplicate MATCH_START is not a new match
        sameOpponent = h.rematch.matchStart();
        h.goneMatch = -1; // match numbers come round again (one byte), so no number is held over from an earlier match
        h.stoppedMatch = -1;
      }
      h.onMatch(e, g, sameOpponent);
      break;
    }
    case 'peer':
      if (e.status === 'gone') h.goneMatch = e.matchId; // noted even after the end, where applyPeer changes nothing
      applyPeer(h, e);
      // The result card keeps its end line, but a peer lost before both results were in is not there to chat to.
      if (h.state === 'ended' && e.matchId === h.current?.matchId) h.chat?.peerAway(e.status !== 'back');
      break;
    case 'result-ack':
      // The relay compared both RESULTs (or the hashes): 0 agreed, 2 the games disagree; 1 (waiting) changes nothing.
      if (h.current === undefined || e.matchId !== h.current.matchId || h.dropPending) break; // A stale answer (the match was dropped or left) must not touch this screen.
      // A peer who timed out, forfeited or is gone sent no RESULT (the service answers "disagreed"): nothing differed, so the end line stays.
      if (e.status === ACK_STATUS.disagreed && h.session?.status !== 'forfeit' && h.goneMatch !== e.matchId) {
        h.view?.say(RESULT_DISAGREE_TEXT);
        h.view?.reportButton(true);
      }
      break;
    case 'gateway-notice':
      if (h.state === 'ended' || h.peerAway) break; // a throttle notice must not replace the end line or the away line
      h.view?.say(GATEWAY_NOTICE_TEXT);
      // Nothing says the trouble is over, and in a fight the line covers part of the arena.
      if (h.state === 'playing') h.deps.after(GATEWAY_NOTICE_MS, () => { if (g === h.gen && h.state === 'playing') h.view?.unsay(GATEWAY_NOTICE_TEXT); });
      break;
    case 'reconnecting':
      h.chat?.reconnecting();
      // Silence is now ours to explain: without this the match times out in 5 s, half of what the service holds it for.
      h.ownLink = 'down';
      h.session?.setPeerAway(true);
      if (h.state === 'ended') break; // a redial note after the end must not replace the end line
      h.view?.say(reconnectText(e.attempt));
      break;
    case 'reconnected':
      h.chat?.reconnected();
      h.ownLink = 'resumed'; // the opponent may be cut too, and the service does not say: keep waiting until their input shows
      switch (reconnectAction(e, h.state, h.current !== undefined, h.queueConfirmed)) {
        case 'note':
          // On the hero pick nothing of theirs need arrive, so the mark goes now; if they are still away, "gone" follows.
          if (h.peerAway && PICKING.has(h.state)) peerBack(h);
          else if (h.peerAway) h.awayHeard = h.session?.stats.packetsReceived ?? 0;
          sayResumed(h);
          break;
        case 'rejoin': h.queueConfirmed = false; c.joinQueue(); h.view?.say(h.base); break;
        case 'lost': h.failWith({ kind: 'match-lost' }); break;
        default: break;
      }
      break;
    case 'resting':
      h.store.rest(e.failure.kind === 'resting' ? e.failure : { retryAfterSec: 0 }, h.deps.wallNow());
      if (h.state === 'playing') h.restAfter = true;
      else h.showRest();
      break;
    case 'error':
      if (!errorShown(e, h.state, h.queueConfirmed)) break;
      if (h.dropPending && e.failure.kind === 'server' && e.failure.code === ERR_BUSY) {
        h.searchAnew();
        break;
      }
      // On the hero pick the link can stay up and the service then says nothing to the opponent: leave, so they are told.
      if (PICKING.has(h.state)) leaveBrokenMatch(h);
      h.failWith(e.failure);
      break;
    case 'closed':
      h.connected = false;
      h.chat?.linkLost();
      if (h.state === 'playing') h.reporter?.noteLink(END_DETAIL.relayClosed);
      if (h.state === 'playing' || h.state === 'ended' || h.state === 'idle') break;
      h.failWith(e.failure ?? { kind: 'closed' }); // no failure = a clean close: the service was reached
      break;
    default:
      break;
  }
}
