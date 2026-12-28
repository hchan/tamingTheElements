import type { SocketLike } from './transport';
import type { FetchLike, FetchResponseLike, OnlineDeps, OnlineFailure, OnlineResult, WsLike } from './online-types';
import { restingSec } from './failure-text';
import { ERR_RESTING } from './relay-errors';
import { encodeText } from './text-codec';
import { HTTP_TIMEOUT_MS, deadline, unlessAborted } from './attempt-limit';

/** Connect plumbing of `OnlineClient` (docs/ONLINE-PROTOCOL.md section 3, 5): HELLO bytes, the socket hub and the session/ticket HTTP calls. */
export const PROTOCOL_VERSION = 3;
/** Error code "relay resting" (`ErrorCode.resting` in src/core/relay/constants.ts; game code cannot import the relay package, a ws-int test pins the two equal). */
export const RESTING_CODE = ERR_RESTING;
/** [choice] Clock-skew margin: a cached session counts as expired this long (at most half its life) before the server says so. */
export const SESSION_SKEW_MS = 60_000;

export const NET: OnlineFailure = { kind: 'network' };
export const fail = (failure: OnlineFailure): { ok: false; failure: OnlineFailure } => ({ ok: false, failure });
export const ok = <T>(value: T): { ok: true; value: T } => ({ ok: true, value });
/** [choice] Longest resting window honoured, one day (online-quick-model.ts MAX_REST_MS is the same value in ms). */
const MAX_REST_SEC = 86_400;
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** Body value if a non-negative integer, else the header if plain digits, else 0. */
const retryAfter = (body: unknown, header: string | null): number => {
  if (typeof body === 'number' && Number.isInteger(body) && body > 0) return body;
  return header !== null && /^\d+$/.test(header) ? Number.parseInt(header, 10) : 0;
};
const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});

export function hello(simVersion: number, resume: number): string {
  const b = Uint8Array.of(0x01, PROTOCOL_VERSION, 0, 0, 0, 0, 0, 0);
  const d = new DataView(b.buffer);
  d.setUint16(2, simVersion);
  d.setUint32(4, resume >>> 0);
  return encodeText(b);
}

/** Keeps one `SocketLike` for the transport across reconnects, so its `seq` counter and reorder state continue (spec section 7). */
export class SocketHub implements SocketLike {
  cur: WsLike | undefined;
  readonly onMessage: ((ev: { data: unknown }) => void)[] = [];
  readonly onClose: (() => void)[] = [];
  get readyState(): number { return this.cur?.readyState === 1 ? 1 : 3; }
  send(data: string): void { this.cur?.send(data); }
  addEventListener(type: 'message' | 'close', listener: ((ev: { data: unknown }) => void) & (() => void)): void {
    (type === 'message' ? this.onMessage : this.onClose).push(listener);
  }
}

/** Session token cache, the HTTP calls (/session, /ticket) and the "relay resting" window. */
export class RelayHttp {
  private token: { value: string; until: number } | undefined;
  private restUntil = 0;

  constructor(private readonly d: OnlineDeps) {}

  /** Seconds left of a known resting window, or 0. */
  restingLeftSec(): number {
    return this.restUntil > this.d.now() ? Math.ceil((this.restUntil - this.d.now()) / 1000) : 0;
  }

  rest(retryAfterSec: number): OnlineFailure {
    retryAfterSec = Math.min(Math.max(0, retryAfterSec), MAX_REST_SEC);
    this.restUntil = this.d.now() + restingSec({ retryAfterSec }) * 1000;
    return { kind: 'resting', retryAfterSec };
  }

  /** Never waits longer than `HTTP_TIMEOUT_MS` (or `signal`): an answer that comes later is dropped and changes nothing. */
  async post(path: string, body: unknown, bearer?: string, signal?: AbortSignal): Promise<OnlineResult<Record<string, unknown>>> {
    const cfg = this.d.config;
    if (!cfg.configured) return fail({ kind: 'not-configured' });
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (bearer !== undefined) headers['Authorization'] = `Bearer ${bearer}`;
    const limit = deadline(this.d.after, HTTP_TIMEOUT_MS, signal);
    const init = { method: 'POST', headers, signal: limit.signal, ...(body === undefined ? {} : { body: JSON.stringify(body) }) };
    const answer = await unlessAborted(this.send(cfg.httpUrl + path, init), limit.signal);
    limit.done();
    if (answer === undefined) return fail(NET);
    const { res, json } = answer;
    const retry = retryAfter(json['retryAfterSec'], res.headers.get('Retry-After'));
    if (num(json['code']) === RESTING_CODE) return fail(this.rest(retry));
    if (res.status < 200 || res.status > 299) return fail({ kind: 'server', code: num(json['code']), retryAfterSec: retry, status: res.status });
    return ok(json);
  }

  /** The request and its body; undefined when it failed. No side effects, so it may be abandoned. */
  private async send(url: string, init: Parameters<FetchLike>[1]): Promise<{ res: FetchResponseLike; json: Record<string, unknown> } | undefined> {
    let res: FetchResponseLike;
    try {
      res = await this.d.fetch(url, init);
    } catch {
      return undefined;
    }
    try {
      return { res, json: rec(await res.json()) };
    } catch {
      return { res, json: {} }; // Body missing or not JSON: callers validate the fields they need.
    }
  }

  async session(body: unknown, force: boolean, signal?: AbortSignal): Promise<OnlineResult<string>> {
    if (!force && this.token && this.token.until > this.d.now()) return ok(this.token.value);
    if (!force) {
      const kept = this.d.guestStore?.load();
      if (kept !== undefined) {
        this.token = { value: kept, until: Number.POSITIVE_INFINITY };
        return ok(kept);
      }
    }
    const r = await this.post('/session', body, undefined, signal);
    if (!r.ok) return r;
    const value = r.value['session'];
    if (typeof value !== 'string' || value === '') return fail({ kind: 'bad-response' });
    const expiresIn = num(r.value['expiresIn']);
    const ttlMs = (expiresIn > 0 ? expiresIn : 60) * 1000; // a zero or negative ttl would expire the token at once and re-mint a guest per call
    this.token = { value, until: this.d.now() + ttlMs - Math.min(SESSION_SKEW_MS, ttlMs / 2) };
    this.d.guestStore?.save(value, ttlMs);
    return ok(value);
  }

  /** `{ticket, url}` of /ticket (wire v3): `url` is the full address to open, the ticket already in it. Anything else is a server fault. */
  async ticket(again = false, remint = true, signal?: AbortSignal): Promise<OnlineResult<string>> {
    const s = await this.session({ kind: 'guest' }, false, signal);
    if (!s.ok) return s;
    const r = await this.post('/ticket', undefined, s.value, signal);
    if (!r.ok) {
      const f = r.failure;
      // A resume keeps its subject: a fresh guest session would be another player, so the resume could never match (never re-mint mid-match).
      if (f.kind !== 'server' || f.status !== 401 || again || !remint) return r;
      this.token = undefined;
      this.d.guestStore?.clear(); // The session ran out early: one fresh guest session.
      return this.ticket(true, remint, signal);
    }
    const t = r.value['ticket'];
    const url = r.value['url'];
    return typeof t === 'string' && t !== '' && typeof url === 'string' && url.startsWith('wss://') ? ok(url) : fail({ kind: 'bad-response' });
  }
}
