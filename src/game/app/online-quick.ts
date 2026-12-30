import type { MatchSetup } from '@core/index';
import { navigateHash } from '@ui/dom';
import type { Screen } from '@ui/screens/screen';
import { buildDesyncReport } from '../net/desync-report';
import { MatchReporter } from '../net/ws/match-report';
import { type MatchEndRecord } from '../net/match-end';
import { restingSec, type OnlineClient, type OnlineEvent, type OnlineFailure } from '../net/ws/online-client';
import { downloadReport } from './download';
import { createLadderRecorder, showRankRow } from './online-ladder';
import { showWebglError } from '../boot/error-screen';
import { detectWebgl } from '../boot/webgl-check';
import { getUiFlags } from '../platform/flags';
import { reloadPage } from '../platform/reload-advice';
import { createSaveStore } from '../platform/storage/create-save-store';
import type { SaveStore } from '../platform/storage/save-store';
import { destroyGame } from './game-handle';
import { ONLINE_LIVE_CLASS, type OnlineArena } from './online-arena';
import {
  checkMatch, CHECKING_TEXT, CONNECTING_TEXT, IDLE_TEXT, LEFT_PAGE_TEXT, MATCHED_TEXT,
  GENERIC_TEXT, HOSTED_CLOSED_NOTE, OPPONENT_READY_TEXT, PICK_SILENT_TEXT, restStore, waitText, WAITING_PICK_TEXT, type QuickState,
} from './online-quick-model';
import { browserDeps, type QuickDeps } from './online-quick-deps';
import {
  concedes, fightOn, leftThePick, noteLeftPage, noteOwedLoss, PICKING, sayLeaving, takeLeftPage, takeOwedLoss, TICK_MS, type MatchEvent, type Session,
} from './online-quick-logic';
import { failurePlan, rejectState, restText } from './online-quick-fail';
import { QuickSetup } from './online-quick-setup';
import { createPickWait } from './online-pick-wait';
import { createQuickRematch } from './online-quick-rematch';
import type { OnlineChat } from './online-chat';
import type { LobbyChatDock } from './lobby-chat-dock';
import type { MountedLobby } from './online-lobby';
import { handleQuickEvent, opponentLeft, sayResumed, startQuickArena, type QuickHost } from './online-quick-flow';
import { mountQuickExtras } from './online-quick-mount';
import type { QuickLobby } from './online-lobby-link';
import { openQuickLive } from './online-quick-live';
import { createQuickView, type QuickView } from './online-quick-view';

/**
 * The Online screen of a build with an online service configured (docs/ONLINE-CLIENT.md "Screen"): guest-first quick match.
 * Find an opponent, pick three heroes, play. One `gen` counter guards every async continuation, so a screen that was left
 * (or a client that was replaced) never touches the page again. Network, clocks and storage come in through `QuickDeps`.
 */
export type { QuickDeps };

/** How often a tab that waits (queued, or idle with a game open for others) asks whether the site has moved on. */
export const BUILD_RECHECK_MS = 5 * 60_000;
/** The longest a resting screen goes without reading the wall clock: a timer does not count the time a computer sleeps. */
const REST_LOOK_MS = 30_000;

/** No match is on screen, so a reload loses nothing. */
const PRE_MATCH: ReadonlySet<QuickState> = new Set<QuickState>(['idle', 'connecting', 'queued', 'busy', 'failed', 'resting']);

/** One ladder save store for the whole tab: a new store per match result leaked a BroadcastChannel each time. */
let ladderStore: SaveStore | undefined;

class QuickScreen implements Screen, QuickHost {
  gen = 0;
  view: QuickView | undefined;
  private lobby: MountedLobby | undefined;
  private live: QuickLobby | undefined;
  private liveWanted = false;
  state: QuickState = 'idle';
  stoppedMatch = -1; // the match id the lockstep session stopped (forfeit or desync): its end line is already on screen
  client: OnlineClient | undefined;
  connected = false;
  queueConfirmed = false;
  /** Why or how this search started, in front of the queue line (no rematch; my open game was closed). */
  queueNote = '';
  /** The text the state shows; overlays (reconnecting, opponent away) put it back when they clear. */
  base = IDLE_TEXT;
  private ticker: (() => void) | undefined;
  linkTimer: (() => void) | undefined;
  private restTimer: (() => void) | undefined;
  private recheck: (() => void) | undefined;
  private qs: QuickSetup | undefined;
  current: MatchEvent | undefined;
  setup: MatchSetup | undefined;
  side: 0 | 1 = 0;
  arena: OnlineArena | undefined;
  session: Session | undefined;
  /** The relay said the peer is disconnected; applied to the session (now, or on its first status if the arena is not up yet). */
  peerAway = false;
  awayHeard: number | undefined;
  goneMatch = -1;
  ownLink: QuickHost['ownLink'] = 'up';
  reporter: MatchReporter | undefined;
  /** How the last match ended; survives dropMatch (which clears the live reporter). */
  lastEnd: MatchEndRecord | undefined;
  /** A resting notice that arrived during a match: shown when it ends. */
  restAfter = false;
  private readonly ladder = createLadderRecorder(() => (ladderStore ??= createSaveStore(() => this.deps.wallNow())),() => this.deps.wallNow());
  /** Records the match, then (read back from what was saved) shows the new rank title if this match is still the one on screen. */
  rank(g: number, m: MatchEvent, winner: number | null): void {
    void this.ladder(m, this.side, winner).then((l) => { if (g === this.gen && this.current === m) showRankRow(this.view?.root ?? document.body, l); });
  }
  private onPageHide: (() => void) | undefined;
  private onPageShow: ((e: PageTransitionEvent) => void) | undefined;
  chat: OnlineChat | undefined;
  private dock: LobbyChatDock | undefined;
  private myName: string | undefined;
  // Kept after the first ask: with storage refusing writes each ask would make up another name than the one the field shows.
  private readonly nameNow = (): string => (this.myName ??= this.deps.liveLobby?.name() ?? this.deps.lobby?.name() ?? '');
  private offTab: (() => void) | undefined;
  readonly store: ReturnType<typeof restStore>;

  offMontage: (() => void) | undefined;
  readonly set = (s: QuickState, text?: string): void => {
    if (s !== 'ended') { this.offMontage?.(); this.offMontage = undefined; }
    this.state = s;
    this.pickWait.watch(s);
    if (text !== undefined) this.base = text;
    // On the hero pick a dropped link keeps its own line: Ready, or the opponent's choice, must not talk over it.
    if (!(PICKING.has(s) && (this.ownLink === 'down' || this.peerAway))) this.view?.say(this.base);
    this.chat?.show(s); // first: a dock that goes away gives up the keys before the screen looks where they are
    this.view?.show(s);
  };
  readonly rematch: ReturnType<typeof createQuickRematch>;
  private readonly pickWait: ReturnType<typeof createPickWait>;
  /** False while the status line tells of a dropped link (ours or theirs): the wait then runs again. */
  private readonly offerNewSearch = (): boolean => {
    if (this.peerAway || this.ownLink === 'down') return false;
    this.base = PICK_SILENT_TEXT;
    this.view?.say(this.base);
    this.view?.offerNew();
    return true;
  };
  private readonly stopTicker = (): void => { this.ticker?.(); this.ticker = undefined; };
  private readonly stopArena = (): void => {
    this.linkTimer?.();
    this.linkTimer = undefined;
    if (this.arena) destroyGame(this.arena.game, this.arena.holder);
    this.arena = undefined;
    this.session = undefined;
    this.peerAway = false;
    this.ownLink = 'up';
    this.view?.root.classList.remove(ONLINE_LIVE_CLASS);
    this.view?.reportButton(false);
  };
  /** Play again was asked: the arena lingers (hidden) until the queue frame is actually out, so RESULT can still be ACKed (see ResultPoll.defer). */
  dropPending = false;
  readonly dropMatch = (): void => {
    this.dropPending = false;
    this.restAfter = false; // "rest when this match ends" belongs to this match only; the rest itself is already stored
    this.rematch.disarm();
    this.pickWait.stop();
    this.lastEnd = this.reporter?.end ?? this.lastEnd;
    this.reporter = undefined;
    this.stopTicker();
    this.stopArena();
    this.qs = undefined;
    this.setup = undefined;
    this.current = undefined;
  };
  readonly closeClient = (): void => {
    const c = this.client;
    this.client = undefined;
    this.connected = false;
    this.queueConfirmed = false;
    c?.close();
  };

  /** The resting words count down with the wait; unchanged words are not written again, so they are not spoken again. */
  private sayRest(text: string): void {
    if (text === this.base) return;
    this.base = text;
    this.view?.say(text);
  }

  /** `note` stays in front of the countdown: a search the wait refused has closed my open game. */
  readonly showRest = (note = ''): void => {
    const left = this.store.remainingMs(this.deps.wallNow());
    this.dropMatch();
    this.closeClient();
    this.stopLive(); // no open games to offer while resting
    this.restTimer?.();
    this.restTimer = undefined;
    const text = note + restText(left);
    this.view?.fail('');
    this.set('resting', text);
    const g = this.gen;
    const wait = (ms: number): void => {
      this.restTimer = this.deps.after(Math.min(ms, REST_LOOK_MS), () => {
        if (g !== this.gen || this.state !== 'resting') return;
        const still = this.store.remainingMs(this.deps.wallNow());
        if (still > 0) { this.sayRest(note + restText(still)); wait(still); return; }
        this.set('idle', IDLE_TEXT);
        if (!this.lobby) this.startLive();
      });
    };
    wait(left);
  };
  readonly failWith = (f: OnlineFailure): void => {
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

  /** Not through `set`: redrawing the pick screen could take the keys from where the player has them. */
  private sayOpponentReady(): void {
    this.base = OPPONENT_READY_TEXT;
    if (this.ownLink !== 'down' && !this.peerAway) this.view?.say(this.base);
  }

  private readonly tickOnce = (g: number): void => {
    if (g !== this.gen || this.client === undefined || this.qs === undefined) return;
    this.client.transport.tick();
    const r = this.qs.poll();
    if (r === 'waiting') {
      // After the setup check's own messages, so a rejected setup keeps its reason.
      if (this.current !== undefined && leftThePick(this.client.transport, this.current.matchId)) {
        this.chat?.peerAway(true); // nobody there to chat to
        opponentLeft(this);
        // The service holds the old match until its own notice and calls a join on this socket busy: Play again takes a new one.
        this.closeClient();
      } else if (this.qs.opponentPicked) {
        if (this.state === 'waiting-pick') this.set('checking', CHECKING_TEXT);
        else if (this.state === 'matched' && this.base !== OPPONENT_READY_TEXT) this.sayOpponentReady();
      }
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

  private readonly startArena = (g: number, s: MatchSetup | undefined): Promise<void> => startQuickArena(this, g, s);

  readonly onMatch = (e: MatchEvent, g: number, sameOpponent: boolean): void => {
    if (e.resumed || (this.current !== undefined && this.current.matchId === e.matchId)) {
      // The same match again after a reconnect: only the note goes away.
      if (this.current !== undefined) sayResumed(this);
      return;
    }
    // A new match: whatever was running (pick or play) is over, and so is a "busy" that overtook this start.
    this.dropMatch();
    this.view?.fail('');
    const ok = checkMatch(e, this.deps.simVersion);
    if (!ok.ok) {
      this.failWith(ok.failure);
      return;
    }
    if (this.client === undefined) return;
    this.current = e;
    this.chat?.newMatch(e.matchId, sameOpponent);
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

  private readonly onEvent = (e: OnlineEvent, c: OnlineClient, g: number): void => { handleQuickEvent(this, e, c, g); };

  /** This page is older than the service: no list, no more asking, only a reload helps. */
  private readonly outdated = (): void => {
    this.stopRecheck();
    this.stopLive();
    this.failWith({ kind: 'update-needed' });
  };
  /** A tab from before a deploy is paired only with tabs as old as itself: say "reload" instead of waiting for nobody. */
  private readonly checkBuild = (): void => {
    const view = this.view;
    void this.deps.deployedSim?.().then((sim) => {
      if (view !== this.view || sim === undefined || sim <= this.deps.simVersion || !PRE_MATCH.has(this.state)) return;
      this.outdated();
    });
  };
  private readonly stopRecheck = (): void => { this.recheck?.(); this.recheck = undefined; };
  /** A deploy can land while the tab waits: ask again every `BUILD_RECHECK_MS` until it is known to be stale. */
  private readonly armRecheck = (): void => {
    this.stopRecheck();
    this.recheck = this.deps.after(BUILD_RECHECK_MS, () => {
      this.armRecheck();
      if (PRE_MATCH.has(this.state)) this.checkBuild();
    });
  };

  private readonly stopLive = (): void => { this.live?.stop(); this.live = undefined; };
  /** Open games on their own socket; a match there makes that socket this screen's client. */
  private readonly startLive = (): void => {
    if (!this.deps.liveLobby || !this.view) return;
    this.stopLive();
    const g = this.gen;
    this.live = openQuickLive({
      deps: this.deps,
      view: this.view,
      wanted: this.liveWanted,
      onAsk: () => { this.liveWanted = true; this.startLive(); this.checkBuild(); },
      name: this.nameNow,
      dock: () => this.dock,
      outdated: this.outdated, rest: this.failWith,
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
    });
  };

  private readonly find = (): void => {
    const note = this.live?.hosting?.() === true ? HOSTED_CLOSED_NOTE : ''; // asked first: stopping the list closes the game
    this.stopLive();
    if (this.store.remainingMs(this.deps.wallNow()) > 0) {
      this.showRest(note); // the service is switched off: no open game is kept (docs/ONLINE-PROTOCOL.md, resting)
      return;
    }
    sayLeaving(this); // "Find a new opponent" leaves the one on the pick screen
    const g = ++this.gen;
    this.queueNote = note;
    this.dropMatch();
    this.closeClient();
    this.view?.fail('');
    this.set('connecting', this.queueNote + CONNECTING_TEXT);
    this.checkBuild();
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
      this.set('queued', this.queueNote + waitText(0));
      c.joinQueue();
    });
  };

  /** Try again: on a live socket just ask the queue again, else start over. */
  private readonly retry = (): void => {
    if (this.connected && this.client !== undefined && this.state === 'busy') {
      this.view?.fail('');
      this.queueConfirmed = false;
      this.queueNote = '';
      this.set('queued', waitText(0));
      this.client.joinQueue();
      return;
    }
    this.find();
  };
  private readonly cancel = (): void => {
    if (this.state === 'queued') this.client?.leaveQueue();
    this.gen++;
    this.dropMatch(); // A deferred Play again keeps the hidden arena (dropPending); Cancel must destroy it.
    this.closeClient();
    this.set('idle', IDLE_TEXT);
    this.startLive();
  };
  private readonly requeue = (note = ''): void => {
    // An opponent who left mid-fight sent no result, so the service still holds the match and would call this socket busy.
    if (this.connected && this.client !== undefined && this.session?.status !== 'forfeit' && this.store.remainingMs(this.deps.wallNow()) <= 0) {
      this.dropPending = this.current !== undefined; // Keep the arena alive (hidden by the queued state) until the deferred join is sent.
      this.queueConfirmed = false;
      this.queueNote = note;
      this.set('queued', note + waitText(0));
      this.client.joinQueue();
      this.checkBuild();
    } else {
      this.dropMatch();
      this.find();
    }
  };
  /** The service refused the search after Play again: it still holds the old match (no result from them). Leave it: new socket. */
  readonly searchAnew = (): void => {
    const note = this.queueNote;
    this.find();
    this.queueNote = note;
    if (this.state === 'connecting') this.set('connecting', note + CONNECTING_TEXT);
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
    if (this.onPageShow) window.removeEventListener('pageshow', this.onPageShow);
    this.onPageShow = undefined;
    if (this.state === 'queued') this.client?.leaveQueue();
    // Read before the concede changes the session's status; this screen's callbacks are already off.
    if (concedes(this) && this.current !== undefined) void this.ladder(this.current, this.side, 1 - this.side);
    sayLeaving(this);
    this.restTimer?.(); this.restTimer = undefined;
    this.stopRecheck();
    this.dropMatch();
    this.closeClient();
    this.offTab?.(); this.offTab = undefined;
    this.chat?.destroy(); this.chat = undefined; this.dock = undefined; this.myName = undefined;
    this.lobby?.stop(); this.lobby = undefined;
    this.stopLive();
    this.offMontage?.(); this.offMontage = undefined;
    this.view?.root.remove();
    this.view = undefined;
  };

  constructor(readonly deps: QuickDeps) {
    this.store = restStore(deps.storage);
    this.pickWait = createPickWait((ms, fn) => deps.after(ms, fn), this.offerNewSearch);
    this.rematch = createQuickRematch({
      now: deps.now, after: (ms, fn) => deps.after(ms, fn), requeue: (note) => { this.requeue(note); },
      say: (t, gone) => { if (this.state === 'ended') this.set('ended', t); if (gone) this.chat?.peerAway(true); },
    });
  }

  mount(container: HTMLElement): void {
    this.gen++;
    this.state = 'idle';
    this.restAfter = false;
    this.liveWanted = false;
    this.view = createQuickView({ find: this.find, cancel: this.cancel, ready: this.ready, retry: this.retry, reload: () => { reloadPage(); }, again: this.again, leave: this.leave, report: this.saveReport });
    container.append(this.view.root);
    const x = mountQuickExtras({ view: this.view, deps: this.deps, nameNow: this.nameNow, setName: (n) => { this.myName = n; this.lobby?.rename(); this.live?.rename?.(); } });
    this.offTab = x.offTab;
    this.dock = x.dock;
    this.chat = x.chat;
    this.lobby = x.lobby;
    if (!x.lobby) this.startLive();
    this.set('idle', takeLeftPage(this.deps.tabStorage) ? LEFT_PAGE_TEXT : IDLE_TEXT);
    if (this.store.remainingMs(this.deps.wallNow()) > 0) this.showRest();
    if (takeOwedLoss(this.deps.storage)) void this.ladder({}, 0, 1); // the fight left by closing or reloading the page
    this.checkBuild();
    this.armRecheck();
    this.onPageHide = () => {
      if (this.state === 'queued') this.client?.leaveQueue();
      if (fightOn(this.state, this.session)) noteLeftPage(this.deps.tabStorage);
      if (concedes(this)) noteOwedLoss(this.deps.storage);
      sayLeaving(this);
      this.client?.close();
    };
    window.addEventListener('pagehide', this.onPageHide);
    // Back from another site can show this page again as it was, its sockets closed by the lines above: start it afresh.
    this.onPageShow = (e) => {
      if (!e.persisted) return;
      this.teardown();
      this.mount(container);
    };
    window.addEventListener('pageshow', this.onPageShow);
  }

  unmount(): void { this.teardown(); }
}

export function quickMatchScreen(deps: QuickDeps = browserDeps()): Screen {
  return new QuickScreen(deps);
}

let active: Screen | undefined;
export function mountQuickMatch(container: HTMLElement): void {
  unmountQuickMatch();
  // A match needs the renderer: say so before an opponent is found for this player and then left waiting.
  if (!detectWebgl(getUiFlags(window.location.search).forceNoWebgl)) {
    showWebglError(container);
    return;
  }
  active = quickMatchScreen();
  active.mount(container);
}
export function unmountQuickMatch(): void {
  active?.unmount();
  active = undefined;
}

export { GENERIC_TEXT, restingSec };
