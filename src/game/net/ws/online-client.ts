import { cleanRoomCode } from '../relay';
import { ERR_VERSION_MISMATCH } from './relay-errors';
import { NET, PROTOCOL_VERSION, RESTING_CODE, RelayHttp, SESSION_SKEW_MS, SocketHub, fail, ok } from './online-handshake';
import { linkQuality, medianRtt, type LinkQuality } from '../link-quality';
import { ABNORMAL_CLOSE, LAST_TRY_LEAD_MS, closeFailure, lastTryWaitMs, reconnectDelayMs } from './close-failure';
import { ResultPoll } from './result-poll';
import { deadline, matchAttemptMs } from './attempt-limit';
import { WebSocketTransport } from './transport';
import { DEFAULT_RESTING_SEC, type OnlineDeps, type OnlineEvent, type OnlineFailure, type OnlineResult, type WsLike } from './online-types';
import { decodeLobby, type Lobby } from './lobby-codec';
import { BACKOFF_MAX_MS, BACKOFF_MS, IDLE_GRACE_MS, MATCH_GRACE_MS, PING_MS, chatFrameFor, chatLineIn, classifyInbound, jitteredMs, nextChatSeq, redialIsFinal, type ChatIn, type ChatRefused } from './online-client-parts';
import { gatewayEvent, inboundBytes } from './inbound';
import { HELLO_TIMEOUT_MS, handshake, type Dialled } from './online-client-handshake';
import { encodeText } from './text-codec';
import { CHAT_CAP_BIT, CHAT_TYPE } from './chat-rules';

/** Client of the relay service (docs/ONLINE-PROTOCOL.md section 3, 5, 7; docs/ONLINE-CLIENT.md). Network and clock are injected; nothing here throws. */
export { PROTOCOL_VERSION, RESTING_CODE, SESSION_SKEW_MS };
export { PING_MS, MATCH_GRACE_MS, IDLE_GRACE_MS, BACKOFF_MS, BACKOFF_MAX_MS };
export type { ChatIn, ChatRefused };
export { HELLO_TIMEOUT_MS };

// Public types and the person-facing texts live in sibling modules; re-exported so imports of this file stay valid.
export { DEFAULT_RESTING_SEC };
export type { FetchLike, FetchResponseLike, OnlineDeps, OnlineEvent, OnlineFailure, OnlineResult, WsCtor, WsLike } from './online-types';
export { friendlyMessage, restingSec } from './failure-text';
export { decodeLobby };

/**
 * One online connection: `connect()` runs session, ticket, WebSocket and HELLO/WELCOME and resolves with a connected `WebSocketTransport`
 * for the session layer. Lobby calls (`joinQueue`, `createRoom`, ...) answer through `onEvent`. A dropped socket reconnects by itself
 * (new ticket, HELLO with the old session id, backoff 0/1/2/4 s with jitter) until the grace ends; version mismatch and `resting`
 * never retry. Call `close()` to leave.
 */
export class OnlineClient {
  readonly transport: WebSocketTransport;
  onEvent: (e: OnlineEvent) => void = () => undefined;
  /** Chat lines never enter the transport, the lockstep or the seq space. */
  onChat: (m: ChatIn) => void = () => undefined;
  onChatError: (e: ChatRefused) => void = () => undefined;
  private readonly hub = new SocketHub();
  private readonly http: RelayHttp;
  private resting: OnlineFailure | undefined;
  /** The latest ERROR frame of this connection: the authority for what a following close means (the close code is a hint). */
  private abnormalStreak = 0;
  /** 1006 closes seen on redial sockets of the current reconnect; counts toward `unstable-link` only, never the backoff. */
  private redialAbnormal = 0;
  private lastError: { code: number; retryAfterSec: number } | undefined;
  private sessionId = 0;
  private inMatch = false;
  /** The match a queue or room frame left: the service replays it on a resume when that frame was lost with the link. */
  private leftMatch: number | undefined;
  /** WELCOME byte 7 of the live connection (bit0 = chat). */
  private caps = 0;
  /** Chat is open for this matchId from MATCH_START until the client leaves (queue, room, close): it outlives RESULT. */
  private chatMatch: number | undefined;
  private chatSeq = 0;
  private stopped = false;
  /** Aborted by `end()`: an attempt still in flight is dropped at once. */
  private readonly closing = new AbortController();
  /** Resume HELLOs given up unanswered. One may reach the service late, which then gives our place to that dead socket. */
  private abandonedResumes = 0;
  private reconnecting = false;
  /** Read through a method so a flag flipped by `close()` during an await is not narrowed away. */
  private over(): boolean { return this.stopped; }
  private cancelPing: (() => void) | undefined;
  private cancelBackoff: (() => void) | undefined;
  private wakeBackoff: (() => void) | undefined;
  private readonly result: ResultPoll; // RESULT timers owned by the client, not the arena
  private readonly rawListeners = new Set<(b: Uint8Array) => void>();
  /** Raw listeners that have thrown: said once, not once a frame. */
  private readonly brokenListeners = new WeakSet<(b: Uint8Array) => void>();
  private welcome: Uint8Array | undefined;

  constructor(private readonly d: OnlineDeps) {
    this.http = new RelayHttp(d);
    this.transport = new WebSocketTransport(this.hub, d.now);
    this.result = new ResultPoll(this.transport, d); this.transport.onResultSent = () => { this.result.begin(); };
  }

  /** Runs once. Never throws; every failure is a typed result. */
  async connect(): Promise<OnlineResult<WebSocketTransport>> {
    const left = this.http.restingLeftSec();
    if (left > 0) return fail({ kind: 'resting', retryAfterSec: left });
    const r = await this.dial(0);
    if (this.over()) { // close() ran while dialling: the socket that got WELCOME must not outlive it.
      if (r.ok) r.value.ws.close();
      return fail(NET);
    }
    if (!r.ok) return r;
    this.sessionId = r.value.sessionId;
    this.schedulePing();
    return ok(this.transport);
  }

  /** Every inbound frame (not chat) as raw bytes, for the open-games list; returns the unsubscribe. */
  onFrame(fn: (b: Uint8Array) => void): () => void {
    this.rawListeners.add(fn);
    return () => { this.rawListeners.delete(fn); };
  }
  /** The WELCOME of the live connection (the handshake consumes it before any listener can exist). */
  welcomeFrame(): Uint8Array | undefined { return this.welcome; }
  /** Sends a ready-made lobby frame (0x24-0x27); false when the socket is down. */
  sendFrame(b: Uint8Array): boolean { return this.sendLobby(Array.from(b)); }
  /**
   * As `sendFrame`, but while our RESULT is unanswered the frame waits for ACK 0/2, at most `waitMs`: until both results are in the
   * service counts the match as running and refuses a rematch offer. A queue or room action replaces a waiting frame.
   */
  sendFrameAfterResult(b: Uint8Array, waitMs: number): boolean { return this.result.defer(() => this.sendFrame(b), undefined, waitMs); }

  joinQueue(): boolean { return this.lobbyAction([0x10, 0]); }
  leaveQueue(): boolean { return this.sendLobby([0x11]); }
  createRoom(): boolean { return this.lobbyAction([0x20]); }
  /** False when the text cannot be a room code (spaces and case are forgiven) or the socket is down. */
  joinRoom(text: string): boolean {
    const code = cleanRoomCode(text);
    return code !== undefined && this.lobbyAction([0x22, ...Array.from({ length: code.length }, (_, i) => code.charCodeAt(i))]);
  }

  /** WELCOME caps of the live connection (bit2 = rematch). */
  relayCaps(): number { return this.caps; }
  /** The relay offers chat (WELCOME caps bit0); read again after 'reconnected'. */
  chatSupported(): boolean { return (this.caps & CHAT_CAP_BIT) !== 0; }

  /**
   * Sends one line to the peer: the chatSeq used (u8, counts per match, wraps) or `undefined` when nothing was sent (no chat cap, not in
   * a match, socket down, text invalid or over 120 UTF-8 bytes). Rate and per-match caps are the caller's and the relay's.
   */
  sendChat(text: string): number | undefined {
    if (!this.chatSupported() || this.chatMatch === undefined || this.hub.readyState !== 1) return undefined;
    const frame = chatFrameFor(this.chatMatch, this.chatSeq, text);
    if (frame === undefined || !this.sendLobby(Array.from(frame))) return undefined;
    const seq = this.chatSeq;
    this.chatSeq = nextChatSeq(seq);
    return seq;
  }

  /** Median round trip of the latest pings, and its grade (spec section 4, Heartbeat). */
  rttMs(): number | undefined { return medianRtt(this.transport.rtts); }
  quality(): LinkQuality | undefined { return this.rttMs() === undefined ? undefined : linkQuality(this.rttMs() ?? 0); }

  /** Steam: the page to navigate to (spec section 3); no UI here. */
  steamStartUrl(): string | undefined {
    return this.d.config.configured ? `${this.d.config.httpUrl}/auth/openid/start` : undefined;
  }

  /** Steam: exchange the one-time code from the URL fragment for a session; the next connect uses it. */
  async signInWithSteam(code: string): Promise<OnlineResult<true>> {
    const r = await this.http.session({ kind: 'steam', code }, true);
    return r.ok ? ok(true) : r;
  }

  close(): void {
    this.end(undefined);
  }

  /**
   * Ticket, open, HELLO, WELCOME. Any failure before WELCOME gets ONE fresh ticket and a second try; a second failure is a failed
   * attempt (wire v3: the handshake never says "ticket invalid" or "resting"). A version mismatch or a resting hint is final at once.
   */
  private async dial(resume: number, limitMs?: () => number): Promise<OnlineResult<Dialled>> {
    for (let attempt = 0; ; attempt++) {
      if (this.over()) return fail(NET);
      const limit = limitMs && deadline(this.d.after, limitMs(), this.closing.signal);
      const signal = limit?.signal ?? this.closing.signal;
      const t = await this.http.ticket(false, resume === 0, signal);
      if (this.over() || !t.ok) { // close() ran during the ticket fetch: open no socket, send no HELLO.
        limit?.done();
        return this.over() || t.ok ? fail(NET) : t;
      }
      const r = await this.handshake(t.value, resume, signal);
      limit?.done();
      if (r.ok || r.failure.kind === 'update-needed' || r.failure.kind === 'resting' || attempt >= 1) return r;
    }
  }

  private handshake(url: string, resume: number, signal: AbortSignal): Promise<OnlineResult<Dialled>> {
    this.lastError = undefined;
    return handshake(this.d, {
      current: () => this.hub.cur,
      reconnecting: () => this.reconnecting,
      countRedialAbnormal: () => { this.redialAbnormal++; },
      event: (e) => { this.onEvent(e); },
      welcomeBytes: (b) => { this.welcome = b; },
      errorFailure: (code, sec) => this.errorFailure(code, sec),
      accepted: (ws, v) => { this.hub.cur = ws; this.caps = v.caps; if (!v.resumed) this.forgetMatch(); },
      closed: (ws, code) => { this.onClose(ws, code); },
      message: (ws, data) => { this.onMessage(ws, data); },
      resumeAbandoned: () => { this.abandonedResumes++; },
    }, url, resume, signal);
  }

  /** Not resumed: the old match is gone. A RESULT or BATCH still repeated for it would draw a closing ERROR from the service. */
  private forgetMatch(): void {
    this.inMatch = false;
    this.leftMatch = undefined;
    this.transport.endMatch();
    this.result.reset(); // A held Play again goes too: the screen asks for its search again on this link.
  }

  private errorFailure(code: number, retryAfterSec: number): OnlineFailure {
    if (code === ERR_VERSION_MISMATCH) return { kind: 'update-needed' };
    if (code === RESTING_CODE) return this.http.rest(retryAfterSec);
    return { kind: 'server', code, retryAfterSec, status: 0 };
  }

  /** Asking for a queue or a room means the last match is over: the idle reconnect budget applies again. */
  private lobbyAction(bytes: number[]): boolean {
    if (this.hub.readyState !== 1) return false;
    let sync = true; // An immediate failure is the return value; only a held action reports through the event.
    const accepted = this.result.defer(
      () => {
        this.leftMatch = this.transport.matchId ?? this.leftMatch;
        this.transport.endMatch(); // Before the send: a MATCH_START answering it must start the next match.
        if (!this.sendLobby(bytes)) return false;
        this.result.stop();
        this.inMatch = false;
        this.chatMatch = undefined; // Queue or room: the pair is over (RESULT alone keeps chat open).
        return true;
      },
      (ok) => { if (!ok && !sync) this.onEvent({ t: 'error', failure: NET }); },
    );
    sync = false;
    return accepted;
  }

  private sendLobby(bytes: number[]): boolean {
    if (this.hub.readyState !== 1) return false;
    try {
      this.hub.send(encodeText(Uint8Array.from(bytes)));
      return true;
    } catch {
      return false;
    }
  }

  private onMessage(ws: WsLike, data: unknown): void {
    if (ws !== this.hub.cur || this.stopped) return;
    const gw = gatewayEvent(data); if (gw) { this.onEvent(gw); return; } // Not a frame: the transport never sees it, so it is not malformed.
    const b = inboundBytes(data);
    if (b?.[0] === CHAT_TYPE) { this.chatIn(b); return; }
    if (b) this.tellRaw(b);
    const c = classifyInbound(b);
    if (c.k === 'lobby') { this.lobby(c.w); return; }
    if (c.k === 'chat-refused') { this.onChatError(c.e); return; } // One refused line: not a server error, no close.
    if (c.k === 'quiet') return; // The raw tap above told the rematch wire; not a server error.
    if (c.k === 'error') {
      this.lastError = { code: c.code, retryAfterSec: c.retryAfterSec };
      this.serverError(c.code, c.retryAfterSec);
    }
    for (const l of this.hub.onMessage) l({ data }); // Match frames (and anything malformed, which the transport counts).
  }

  /** A screen's own listener (open games, rematch) that throws must not cost the match its frame. */
  private tellRaw(b: Uint8Array): void {
    for (const l of this.rawListeners) {
      try {
        l(b);
      } catch (e) {
        if (!this.brokenListeners.has(l)) console.error('a lobby listener stopped working', e);
        this.brokenListeners.add(l);
      }
    }
  }

  /** A peer line: only for the running match, strict length and UTF-8; anything else is dropped without a trace (not malformed, not fatal). */
  private chatIn(b: Uint8Array): void {
    const m = chatLineIn(b, this.chatMatch);
    if (m) this.onChat(m);
  }

  private lobby(w: Lobby): void {
    switch (w.t) {
      case 'welcome': this.caps = w.caps; break; // A duplicate answer is tolerated (spec section 6).
      case 'match': {
        if (w.matchId === this.leftMatch) { this.leftMatch = undefined; break; } // The replay, once.
        this.leftMatch = undefined;
        // The running matchId again (after a resume, or a repeated frame) is the same match: a restart would freeze the fight.
        const resumed = this.inMatch && w.matchId === this.transport.matchId;
        if (!resumed) this.result.reset();
        this.transport.startMatch(w.matchId, resumed);
        this.chatMatch = w.matchId;
        if (!resumed) this.chatSeq = 0;
        this.inMatch = true;
        this.onEvent({ ...w, resumed });
        break;
      }
      case 'result-ack':
        if (this.transport.matchId !== undefined && w.matchId !== this.transport.matchId) break; // Answer for an earlier match.
        // 0 (agreed) and 1 (waiting) answer our RESULT: unasked, they mean nothing. 2 also arrives unasked (the games differ).
        if (w.status !== 2 && !this.transport.resultSent) break;
        this.transport.stopRetry();
        this.result.onAck(w.status); // 1 = waiting for the peer's RESULT: keep the match open (linger BATCH still flows) and re-poll.
        if (w.status !== 1) { this.transport.endMatch(); this.inMatch = false; }
        this.onEvent(w);
        break;
      case 'peer':
        if (this.transport.matchId === undefined || w.matchId === this.transport.matchId) this.onEvent(w);
        break;
      default:
        if (w.t === 'queue') this.leftMatch = undefined; // The service took the search: what follows is new.
        this.onEvent(w);
    }
  }

  private serverError(code: number, retryAfterSec: number): void {
    const failure = this.errorFailure(code, retryAfterSec);
    if (failure.kind === 'update-needed') this.end(failure);
    else if (failure.kind === 'resting') {
      this.resting = failure;
      this.onEvent({ t: 'resting', failure });
    } else this.onEvent({ t: 'error', failure });
  }

  private onClose(ws: WsLike, code: number | undefined): void {
    if (ws !== this.hub.cur || this.stopped) return;
    this.abnormalStreak = code === ABNORMAL_CLOSE ? this.abnormalStreak + 1 : 0; // Repeated 1006 lengthens the retry wait.
    // The ERROR frame decides; the close code is only a hint when no frame arrived (wire v3).
    const f = this.lastError ? this.errorFailure(this.lastError.code, this.lastError.retryAfterSec) : closeFailure(code);
    if (f.kind === 'update-needed' || f.kind === 'resting' || this.resting) this.end(this.resting ?? (f.kind === 'resting' ? this.http.rest(0) : f));
    else if (code === 1000 && !this.lastError && this.abandonedResumes === 0) this.end(undefined);
    else {
      // A clean close with an abandoned resume outstanding is that late HELLO taking our place: take it back, once for each.
      if (code === 1000 && !this.lastError) this.abandonedResumes--;
      void this.reconnect().catch(() => { this.reconnecting = false; this.end(NET); }); // A throw (e.g. in onEvent) must not leave the flag set.
    }
  }

  private async reconnect(): Promise<void> {
    if (this.reconnecting) return;
    this.reconnecting = true;
    this.redialAbnormal = 0;
    const held = this.inMatch; // The server is holding our place in a match.
    const start = this.d.now(), budget = held ? MATCH_GRACE_MS : IDLE_GRACE_MS;
    const lastTryAt = held ? budget - jitteredMs(LAST_TRY_LEAD_MS, this.d.random()) : 0; // ms after the drop, in a match
    let hintSec = 0; // retryAfterSec of the last failure: a floor for the next wait
    for (let n = 0; !this.over(); n++) {
      if (n > 0 && this.d.now() - start >= budget) break;
      const base = reconnectDelayMs(n, hintSec, this.abnormalStreak, BACKOFF_MS, BACKOFF_MAX_MS);
      if (base > 0) {
        let wait = jitteredMs(base, this.d.random());
        if (held) {
          const floor = reconnectDelayMs(n, hintSec, this.abnormalStreak, [], BACKOFF_MAX_MS); // no ladder: the hint and the 1006 backoff only
          wait = lastTryWaitMs(wait, this.d.now() - start, lastTryAt, floor);
        }
        await new Promise<void>((r) => {
          this.wakeBackoff = r;
          this.cancelBackoff = this.d.after(wait, r);
        });
        this.cancelBackoff = this.wakeBackoff = undefined;
      }
      if (this.over()) break;
      this.onEvent({ t: 'reconnecting', attempt: n + 1 });
      const r = await this.dial(this.sessionId, held ? () => matchAttemptMs(this.d.now() - start, lastTryAt) : undefined);
      if (this.over()) {
        if (r.ok) r.value.ws.close();
        break;
      }
      if (r.ok) {
        this.sessionId = r.value.sessionId;
        this.reconnecting = false;
        this.abnormalStreak = 0;
        this.onEvent({ t: 'reconnected', resumed: r.value.resumed });
        return;
      }
      hintSec = r.failure.kind === 'server' ? r.failure.retryAfterSec : 0;
      if (redialIsFinal(r.failure)) { // Includes 401: the session is gone, more tries cannot resume.
        this.reconnecting = false;
        this.end(r.failure);
        return;
      }
    }
    this.reconnecting = false;
    this.end(this.abnormalStreak + this.redialAbnormal >= 2 ? { kind: 'unstable-link' } : NET); // Repeated 1006 gets its own words.
  }

  private schedulePing(): void {
    this.cancelPing = this.d.after(PING_MS, () => {
      if (this.stopped) return;
      if (this.hub.readyState === 1) { this.transport.ping(); this.transport.sayPausedAgain(); }
      this.schedulePing();
    });
  }

  /** Final state: stop timers, close the socket, tell the transport and the app once. */
  private end(failure: OnlineFailure | undefined): void {
    if (this.stopped) return;
    this.stopped = true;
    this.closing.abort();
    this.chatMatch = undefined;
    this.cancelPing?.();
    this.cancelBackoff?.(); // Close during a backoff wait: drop the timer and wake the loop so it exits via over().
    this.wakeBackoff?.();
    this.result.reset();
    const ws = this.hub.cur;
    try { ws?.close(1000); } catch { /* already closed */ }
    for (const l of this.hub.onClose) l();
    this.onEvent({ t: 'closed', failure });
  }
}
