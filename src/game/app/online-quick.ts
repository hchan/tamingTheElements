import type { MatchSetup } from '@core/index';
import { navigateHash } from '@ui/dom';
import type { Screen } from '@ui/screens/screen';
import { buildDesyncReport } from '../net/desync-report';
import { linkLine } from '../net/link-quality';
import { ACK_STATUS, MatchReporter } from '../net/ws/match-report';
import { END_DETAIL, type MatchEndRecord } from '../net/match-end';
import { restingSec, type OnlineClient, type OnlineEvent, type OnlineFailure } from '../net/ws/online-client';
import { downloadReport } from './download';
import { createLadderRecorder, showRankRow } from './online-ladder';
import { createSaveStore } from '../platform/storage/create-save-store';
import { destroyGame } from './game-handle';
import { launchOnlineArena, type OnlineArena } from './online-arena';
import {
  checkMatch, CHECKING_TEXT, GATEWAY_NOTICE_TEXT, CONNECTING_TEXT, endText, IDLE_TEXT, MATCHED_TEXT, OPPONENT_AWAY_TEXT,
  OPPONENT_LEFT_TEXT, GENERIC_TEXT, reconnectText, RESULT_DISAGREE_TEXT, restStore, waitText, WAITING_PICK_TEXT, type QuickState,
} from './online-quick-model';
import { browserDeps, type QuickDeps } from './online-quick-deps';
import {
  applyArenaStatus, arenaOptions, errorShown, peerAction, reconnectAction, startLinkRefresh, TICK_MS, type MatchEvent, type Session,
} from './online-quick-logic';
import { failurePlan, rejectState, restText } from './online-quick-fail';
import { QuickSetup } from './online-quick-setup';
import { createQuickRematch } from './online-quick-rematch';
import type { OnlineChat } from './online-chat';
import type { LobbyChatDock } from './lobby-chat-dock';
import type { MountedLobby } from './online-lobby';
import { mountQuickExtras } from './online-quick-mount';
import { heroElementByte, showListButton, startQuickLobby, type QuickLobby } from './online-lobby-link';
import { createQuickView, type QuickView } from './online-quick-view';

/**
 * The Online screen of a build with an online service configured (docs/ONLINE-CLIENT.md "Screen"): guest-first quick match.
 * Find an opponent, pick three heroes, play. One `gen` counter guards every async continuation, so a screen that was left
 * (or a client that was replaced) never touches the page again. Network, clocks and storage come in through `QuickDeps`.
 */
export type { QuickDeps };

class QuickScreen implements Screen {
  private gen = 0;
  private view: QuickView | undefined;
  private lobby: MountedLobby | undefined;
  private live: QuickLobby | undefined;
  private liveWanted = false;
  private state: QuickState = 'idle';
  private stoppedMatch = -1; // the match id the lockstep session stopped (forfeit or desync): its end line is already on screen
  private client: OnlineClient | undefined;
  private connected = false;
  private queueConfirmed = false;
  /** The text the state shows; overlays (reconnecting, opponent away) put it back when they clear. */
  private base = IDLE_TEXT;
  private ticker: (() => void) | undefined;
  private linkTimer: (() => void) | undefined;
  private restTimer: (() => void) | undefined;
  private qs: QuickSetup | undefined;
  private current: MatchEvent | undefined;
  private setup: MatchSetup | undefined;
  private side: 0 | 1 = 0;
  private arena: OnlineArena | undefined;
  private session: Session | undefined;
  /** The relay said the peer is disconnected; applied to the session (now, or on its first status if the arena is not up yet). */
  private peerAway = false;
  private reporter: MatchReporter | undefined;
  /** How the last match ended; survives dropMatch (which clears the live reporter). */
  private lastEnd: MatchEndRecord | undefined;
  /** A resting notice that arrived during a match: shown when it ends. */
  private restAfter = false;
  private readonly ladder = createLadderRecorder(() => createSaveStore(() => this.deps.wallNow()), () => this.deps.wallNow());
  /** Records the match, then (read back from what was saved) shows the new rank title if this match is still the one on screen. */
  private rank(g: number, m: MatchEvent, winner: number | null): void {
    void this.ladder(m.matchId, this.side, winner).then((l) => { if (g === this.gen && this.current === m) showRankRow(this.view?.root ?? document.body, l); });
  }
  private onPageHide: (() => void) | undefined;
  private chat: OnlineChat | undefined;
  private dock: LobbyChatDock | undefined;
  private myName: string | undefined;
  private readonly nameNow = (): string => this.myName ?? this.deps.liveLobby?.name() ?? this.deps.lobby?.name() ?? '';
  private offTab: (() => void) | undefined;
  private readonly store: ReturnType<typeof restStore>;

  private readonly set = (s: QuickState, text?: string): void => {
    this.state = s;
    if (text !== undefined) this.base = text;
    this.view?.say(this.base);
    this.view?.show(s);
    this.chat?.show(s);
  };
  private readonly rematch: ReturnType<typeof createQuickRematch>;
  private readonly stopTicker = (): void => { this.ticker?.(); this.ticker = undefined; };
  private readonly stopArena = (): void => {
    this.linkTimer?.();
    this.linkTimer = undefined;
    if (this.arena) destroyGame(this.arena.game, this.arena.holder);
    this.arena = undefined;
    this.session = undefined;
    this.peerAway = false;
    this.view?.root.classList.remove('onlineLive');
    this.view?.reportButton(false);
  };
  /** Play again was asked: the arena lingers (hidden) until the queue frame is actually out, so RESULT can still be ACKed (see ResultPoll.defer). */
  private dropPending = false;
  private readonly dropMatch = (): void => {
    this.dropPending = false;
    this.rematch.disarm();
    this.lastEnd = this.reporter?.end ?? this.lastEnd;
    this.reporter = undefined;
    this.stopTicker();
    this.stopArena();
    this.qs = undefined;
    this.setup = undefined;
    this.current = undefined;
  };
  private readonly closeClient = (): void => {
    const c = this.client;
    this.client = undefined;
    this.connected = false;
    this.queueConfirmed = false;
    c?.close();
  };

  private readonly showRest = (): void => {
    const left = this.store.remainingMs(this.deps.wallNow());
    this.dropMatch();
    this.closeClient();
    this.restTimer?.();
    this.restTimer = undefined;
    const text = restText(left);
    this.view?.fail('');
    this.set('resting', text);
    const g = this.gen;
    this.restTimer = this.deps.after(left, () => {
      if (g === this.gen && this.state === 'resting') this.set('idle', IDLE_TEXT);
    });
  };
  private readonly failWith = (f: OnlineFailure): void => {
    if (f.kind === 'resting') {
      this.store.rest(f, this.deps.wallNow());
      this.showRest();
      return;
    }
    const plan = failurePlan(f);
    this.dropMatch();
    if (plan.closeClient) this.closeClient();
    this.view?.fail(plan.text);
    this.set(plan.state, plan.text);
  };

  private readonly tickOnce = (g: number): void => {
    if (g !== this.gen || this.client === undefined || this.qs === undefined) return;
    this.client.transport.tick();
    const r = this.qs.poll();
    if (r === 'waiting') {
      if (this.state === 'waiting-pick' && this.qs.opponentPicked) this.set('checking', CHECKING_TEXT);
      return;
    }
    this.stopTicker();
    if (r.t === 'rejected') {
      this.closeClient();
      this.dropMatch();
      const rej = rejectState(r.reason);
      this.view?.fail(rej.text);
      this.set(rej.state, rej.text);
      return;
    }
    void this.startArena(g, r.setup);
  };

  private readonly startArena = async (g: number, s: MatchSetup | undefined): Promise<void> => {
    const c = this.client;
    const m = this.current;
    const ok = m === undefined ? undefined : checkMatch(m, this.deps.simVersion);
    if (s === undefined || c === undefined || m === undefined || ok === undefined || !ok.ok) return;
    this.setup = s;
    this.side = ok.slot;
    const rep = new MatchReporter(c.transport, m.matchId, this.deps.now);
    this.reporter = rep;
    this.lastEnd = undefined;
    this.set('playing', '');
    showRankRow(this.view?.root ?? document.body, null);
    this.view?.fail('');
    const a = await launchOnlineArena(arenaOptions({
      node: this.view?.root ?? document.body,
      setup: s,
      slot: ok.slot,
      matchId: m.matchId,
      input: c.transport,
      inputDelay: ok.inputDelay,
      batchEvery: ok.batchEvery,
      onEnd: (end) => {
        if (g !== this.gen || this.current !== m) return;
        if (this.session !== undefined) rep.finish(this.session, end.winner);
        this.rank(g, m, end.winner);
        // The finished arena stays up (its session keeps answering the opponent) until the next match or the screen closes.
        if (this.restAfter) {
          this.restAfter = false;
          this.showRest();
          return;
        }
        this.set('ended', endText(end.winner, this.side, end.rounds));
        this.rematch.arm(c);
      },
      onStatus: (st, sess) => {
        if (g !== this.gen || this.current !== m) return;
        const first = this.session === undefined;
        this.session = sess;
        if (first && this.peerAway) sess.setPeerAway(true);
        rep.update(sess);
        if (st === 'forfeit') this.rank(g, m, sess.winner);
        if (applyArenaStatus({ st, sess, rep, matchId: m.matchId, view: this.view, set: this.set }).stopped) this.stoppedMatch = m.matchId;
      },
    }));
    if (g !== this.gen || this.current !== m) {
      destroyGame(a.game, a.holder);
      return;
    }
    this.arena = a;
    startLinkRefresh({
      after: this.deps.after,
      alive: () => g === this.gen && this.arena === a,
      paint: () => { this.view?.link(linkLine(c.rttMs(), this.session?.stats)); },
      keep: (stop) => { this.linkTimer = stop; },
    });
  };

  private readonly onMatch = (e: MatchEvent, g: number): void => {
    if (e.resumed || (this.current !== undefined && this.current.matchId === e.matchId)) {
      // The same match again after a reconnect: only the note goes away.
      if (this.current !== undefined) this.view?.say(this.base);
      return;
    }
    // A new match: whatever was running (pick or play) is over.
    this.dropMatch();
    const ok = checkMatch(e, this.deps.simVersion);
    if (!ok.ok) {
      this.failWith(ok.failure);
      return;
    }
    if (this.client === undefined) return;
    this.current = e;
    this.chat?.newMatch(e.matchId);
    this.side = ok.slot;
    this.qs = new QuickSetup(this.client.transport.control, ok.slot, e.seed);
    this.queueConfirmed = false;
    this.set('matched', MATCHED_TEXT);
    this.view?.lockPick(false);
    const again = (): void => {
      this.tickOnce(g);
      if (g === this.gen && this.qs !== undefined && this.ticker !== undefined) this.ticker = this.deps.after(TICK_MS, again);
    };
    this.ticker = this.deps.after(TICK_MS, again);
  };

  private readonly onEvent = (e: OnlineEvent, c: OnlineClient, g: number): void => {
    if (g !== this.gen || c !== this.client) return;
    switch (e.t) {
      case 'queue':
        this.queueConfirmed = true;
        if (this.dropPending) this.dropMatch(); // The deferred queue frame went out: the old match is over.
        if (this.state === 'queued') this.set('queued', waitText(e.waitingSec));
        break;
      case 'match':
        this.rematch.matchStart();
        this.onMatch(e, g);
        break;
      case 'peer': {
        const act = peerAction(e, this.current, this.state, this.stoppedMatch);
        if (act === 'ignore') break;
        this.chat?.peerAway(e.status !== 'back');
        if (act === 'away') {
          this.peerAway = true;
          this.session?.setPeerAway(true);
          this.view?.say(OPPONENT_AWAY_TEXT);
        } else if (act === 'back') {
          this.peerAway = false;
          this.session?.setPeerAway(false);
          this.view?.say(this.base);
        } else {
          this.reporter?.left(this.session?.simTick ?? 0);
          this.dropMatch();
          this.set('ended', OPPONENT_LEFT_TEXT);
        }
        break;
      }
      case 'result-ack':
        // The relay compared both RESULTs (or the hashes): 0 agreed, 2 the games disagree; 1 (waiting) changes nothing.
        if (this.current === undefined || e.matchId !== this.current.matchId || this.dropPending) break; // A stale answer (the match was dropped or left) must not touch this screen.
        // After a timeout or forfeit the peer never sent a RESULT (a gone peer is answered "disagreed"): nothing differed, so the end line stays.
        if (e.status === ACK_STATUS.disagreed && this.session?.status !== 'forfeit') {
          this.view?.say(RESULT_DISAGREE_TEXT);
          this.view?.reportButton(true);
        }
        break;
      case 'gateway-notice':
        if (this.state === 'ended') break; // a throttle notice after the end must not replace the end line
        this.view?.say(GATEWAY_NOTICE_TEXT);
        break;
      case 'reconnecting':
        this.chat?.reconnecting();
        if (this.state === 'ended') break; // a redial note after the end must not replace the end line
        this.view?.say(reconnectText(e.attempt));
        break;
      case 'reconnected':
        this.chat?.reconnected();
        switch (reconnectAction(e, this.state, this.current !== undefined)) {
          case 'note': this.view?.say(this.base); break;
          case 'rejoin': this.queueConfirmed = false; c.joinQueue(); this.view?.say(this.base); break;
          case 'lost': this.failWith({ kind: 'network' }); break;
          default: break;
        }
        break;
      case 'resting':
        this.store.rest(e.failure.kind === 'resting' ? e.failure : { retryAfterSec: 0 }, this.deps.wallNow());
        if (this.state === 'playing') this.restAfter = true;
        else this.showRest();
        break;
      case 'error':
        if (errorShown(e, this.state, this.queueConfirmed)) this.failWith(e.failure);
        break;
      case 'closed':
        this.connected = false;
        if (this.state === 'playing') this.reporter?.noteLink(END_DETAIL.relayClosed);
        if (this.state === 'playing' || this.state === 'ended' || this.state === 'idle') break;
        this.failWith(e.failure ?? { kind: 'network' });
        break;
      default:
        break;
    }
  };

  private readonly stopLive = (): void => { this.live?.stop(); this.live = undefined; };
  /** Open games on their own socket; a match there makes that socket this screen's client. */
  private readonly startLive = (): void => {
    if (!this.deps.liveLobby || !this.view) return;
    this.stopLive();
    if (!this.liveWanted) {
      // No socket until the player asks (lobby-10c).
      const ask = showListButton(() => { this.liveWanted = true; ask.remove(); this.startLive(); });
      this.view.root.querySelector('#quickBack')?.before(ask);
      this.live = { holder: ask, stop: () => { ask.remove(); } };
      return;
    }
    const g = this.gen;
    this.live = startQuickLobby({
      client: this.deps.client,
      now: this.deps.now,
      after: this.deps.after,
      name: this.nameNow,
      onConnected: (c) => { this.dock?.attach(c); },
      onState: (s) => { this.dock?.sync(s); },
      element: () => (this.view ? heroElementByte(this.view.pick().race) : 0),
      adopt: (c, e) => {
        if (g !== this.gen) { c.close(); return; }
        this.live = undefined;
        this.closeClient();
        this.client = c;
        this.connected = true;
        c.onEvent = (ev) => { this.onEvent(ev, c, g); };
        this.chat?.attach(c);
        this.onEvent(e, c, g);
      },
      onFail: () => { /* no list; Find an opponent still works */ },
    });
    this.view.root.querySelector('#quickBack')?.before(this.live.holder);
  };

  private readonly find = (): void => {
    this.stopLive();
    if (this.store.remainingMs(this.deps.wallNow()) > 0) {
      this.showRest();
      return;
    }
    const g = ++this.gen;
    this.dropMatch();
    this.closeClient();
    this.view?.fail('');
    this.set('connecting', CONNECTING_TEXT);
    const c = this.deps.client();
    this.client = c;
    c.onEvent = (e) => { this.onEvent(e, c, g); };
    this.chat?.attach(c);
    void c.connect().then((r) => {
      if (g !== this.gen || c !== this.client) return;
      if (!r.ok) {
        this.failWith(r.failure);
        return;
      }
      this.connected = true;
      this.set('queued', waitText(0));
      c.joinQueue();
    });
  };

  /** Try again: on a live socket just ask the queue again, else start over. */
  private readonly retry = (): void => {
    if (this.connected && this.client !== undefined && this.state === 'busy') {
      this.view?.fail('');
      this.queueConfirmed = false;
      this.set('queued', waitText(0));
      this.client.joinQueue();
      return;
    }
    this.find();
  };
  private readonly cancel = (): void => {
    if (this.state === 'queued') this.client?.leaveQueue();
    this.gen++;
    this.closeClient();
    this.set('idle', IDLE_TEXT);
    this.startLive();
  };
  private readonly requeue = (): void => {
    if (this.connected && this.client !== undefined) {
      this.dropPending = this.current !== undefined; // Keep the arena alive (hidden by the queued state) until the deferred join is sent.
      this.queueConfirmed = false;
      this.set('queued', waitText(0));
      this.client.joinQueue();
    } else {
      this.dropMatch();
      this.find();
    }
  };
  /** Same opponent first when the relay offers it (caps bit 2); else, and when that gives up, the normal queue. */
  private readonly again = (): void => { if (!this.rematch.again()) this.requeue(); };
  private readonly leave = (): void => { this.teardown(); navigateHash('main'); };
  private readonly ready = (): void => {
    if (this.qs === undefined || this.view === undefined || this.state !== 'matched') return;
    this.qs.ready(this.view.pick());
    this.view.lockPick(true);
    this.set('waiting-pick', WAITING_PICK_TEXT);
  };
  private readonly saveReport = (): void => {
    if (this.setup !== undefined && this.session !== undefined) downloadReport(buildDesyncReport(this.setup, this.session, this.reporter?.end ?? this.lastEnd));
  };

  private readonly teardown = (): void => {
    this.gen++;
    if (this.onPageHide) window.removeEventListener('pagehide', this.onPageHide);
    this.onPageHide = undefined;
    if (this.state === 'queued') this.client?.leaveQueue();
    this.restTimer?.(); this.restTimer = undefined;
    this.dropMatch();
    this.closeClient();
    this.offTab?.(); this.offTab = undefined;
    this.chat?.destroy(); this.chat = undefined; this.dock = undefined; this.myName = undefined;
    this.lobby?.stop(); this.lobby = undefined;
    this.stopLive();
    this.view?.root.remove();
    this.view = undefined;
  };

  constructor(private readonly deps: QuickDeps) {
    this.store = restStore(deps.storage);
    this.rematch = createQuickRematch({
      now: deps.now, after: (ms, fn) => deps.after(ms, fn), requeue: () => { this.requeue(); },
      say: (t) => { if (this.state === 'ended') this.set('ended', t); },
    });
  }

  mount(container: HTMLElement): void {
    this.gen++;
    this.state = 'idle';
    this.restAfter = false;
    this.liveWanted = false;
    this.view = createQuickView({ find: this.find, cancel: this.cancel, ready: this.ready, retry: this.retry, reload: () => { window.location.reload(); }, again: this.again, leave: this.leave, report: this.saveReport });
    container.append(this.view.root);
    const x = mountQuickExtras({ view: this.view, deps: this.deps, nameNow: this.nameNow, setName: (n) => { this.myName = n; } });
    this.offTab = x.offTab;
    this.dock = x.dock;
    this.chat = x.chat;
    this.lobby = x.lobby;
    if (!x.lobby) this.startLive();
    this.set('idle', IDLE_TEXT);
    if (this.store.remainingMs(this.deps.wallNow()) > 0) this.showRest();
    this.onPageHide = () => {
      if (this.state === 'queued') this.client?.leaveQueue();
      this.client?.close();
    };
    window.addEventListener('pagehide', this.onPageHide);
  }

  unmount(): void { this.teardown(); }
}

export function quickMatchScreen(deps: QuickDeps = browserDeps()): Screen {
  return new QuickScreen(deps);
}

let active: Screen | undefined;
export function mountQuickMatch(container: HTMLElement): void {
  active?.unmount();
  active = quickMatchScreen();
  active.mount(container);
}
export function unmountQuickMatch(): void {
  active?.unmount();
  active = undefined;
}

export { GENERIC_TEXT, restingSec };
