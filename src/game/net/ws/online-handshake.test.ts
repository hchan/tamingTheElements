import { describe, expect, it } from 'vitest';
import { NET, PROTOCOL_VERSION, RESTING_CODE, RelayHttp, SESSION_SKEW_MS, SocketHub, fail, hello, ok } from './online-handshake';
import { decodeText } from './text-codec';
import type { FetchLike, FetchResponseLike, OnlineDeps, WsLike } from './online-types';
import { ERR_FULL } from './relay-errors';

interface Call { url: string; method: string; headers: Record<string, string>; body?: string }

function res(status: number, json: unknown, headers: Record<string, string> = {}): FetchResponseLike {
  return {
    status,
    headers: { get: (n) => headers[n] ?? null },
    json: () => (json === undefined ? Promise.reject(new Error('no body')) : Promise.resolve(json)),
  };
}

function setup(replies: (FetchResponseLike | Error)[], extra: Partial<OnlineDeps> = {}) {
  const calls: Call[] = [];
  const clock = { t: 1000 };
  const fetch: FetchLike = (url, init) => {
    calls.push({ url, ...init });
    const r = replies.shift();
    if (r === undefined) throw new Error('unexpected fetch');
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
  };
  const deps = {
    config: { configured: true, httpUrl: 'https://relay.test' },
    fetch,
    now: () => clock.t,
    after: () => () => undefined,
    ...extra,
  } as unknown as OnlineDeps;
  return { http: new RelayHttp(deps), calls, clock };
}

describe('hello', () => {
  it('encodes type, protocol version, sim version and resume big-endian', () => {
    const b = decodeText(hello(0x1234, 0xdeadbeef));
    expect(Array.from(b ?? [])).toEqual([0x01, PROTOCOL_VERSION, 0x12, 0x34, 0xde, 0xad, 0xbe, 0xef]);
  });
  it('wraps resume to uint32', () => {
    expect(Array.from(decodeText(hello(1, -1)) ?? []).slice(4)).toEqual([255, 255, 255, 255]);
  });
});

describe('ok / fail', () => {
  it('wrap values', () => {
    expect(ok(5)).toEqual({ ok: true, value: 5 });
    expect(fail(NET)).toEqual({ ok: false, failure: { kind: 'network' } });
  });
});

describe('SocketHub', () => {
  it('is closed (3) without a socket or while not open, open (1) when the current socket is', () => {
    const hub = new SocketHub();
    expect(hub.readyState).toBe(3);
    hub.send('x'); // no socket: no throw
    const sent: string[] = [];
    hub.cur = { readyState: 0, send: (d: string) => sent.push(d) } as unknown as WsLike;
    expect(hub.readyState).toBe(3);
    hub.cur = { readyState: 1, send: (d: string) => sent.push(d) } as unknown as WsLike;
    expect(hub.readyState).toBe(1);
    hub.send('hi');
    expect(sent).toEqual(['hi']);
  });
  it('files listeners by type', () => {
    const hub = new SocketHub();
    const m = (): void => undefined;
    const c = (): void => undefined;
    hub.addEventListener('message', m);
    hub.addEventListener('close', c);
    expect(hub.onMessage).toEqual([m]);
    expect(hub.onClose).toEqual([c]);
  });
});

describe('RelayHttp.post', () => {
  it('fails not-configured without fetching', async () => {
    const { http, calls } = setup([], { config: { configured: false } as OnlineDeps['config'] });
    expect(await http.post('/x', {})).toEqual(fail({ kind: 'not-configured' }));
    expect(calls).toHaveLength(0);
  });
  it('sends json body and bearer', async () => {
    const { http, calls } = setup([res(200, { a: 1 })]);
    expect(await http.post('/p', { k: 1 }, 'tok')).toEqual(ok({ a: 1 }));
    expect(calls[0]).toMatchObject({ url: 'https://relay.test/p', method: 'POST', body: '{"k":1}' });
    expect(calls[0]?.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok' });
  });
  it('omits body and auth when undefined', async () => {
    const { http, calls } = setup([res(200, {})]);
    await http.post('/p', undefined);
    expect(calls[0]).not.toHaveProperty('body');
    expect(calls[0]?.headers).not.toHaveProperty('Authorization');
  });
  it('maps a thrown fetch to network', async () => {
    const { http } = setup([new Error('down')]);
    expect(await http.post('/p', {})).toEqual(fail(NET));
  });
  it('maps non-2xx to a server failure with code and Retry-After header', async () => {
    const { http } = setup([res(429, { code: ERR_FULL }, { 'Retry-After': '12' })]);
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'server', code: ERR_FULL, retryAfterSec: 12, status: 429 }));
  });
  it('prefers body retryAfterSec and tolerates a non-json body', async () => {
    const { http } = setup([res(500, { retryAfterSec: 3 }, { 'Retry-After': '99' }), res(502, undefined)]);
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'server', code: 0, retryAfterSec: 3, status: 500 }));
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'server', code: 0, retryAfterSec: 0, status: 502 }));
  });
  it('treats 2xx with an unreadable body as ok with {}', async () => {
    const { http } = setup([res(200, undefined)]);
    expect(await http.post('/p', {})).toEqual(ok({}));
  });
  it('turns the resting code into a resting failure and opens the window', async () => {
    const { http, clock } = setup([res(503, { code: RESTING_CODE, retryAfterSec: 30 })]);
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'resting', retryAfterSec: 30 }));
    expect(http.restingLeftSec()).toBe(30);
    clock.t += 10_500;
    expect(http.restingLeftSec()).toBe(20);
    clock.t += 20_000;
    expect(http.restingLeftSec()).toBe(0);
  });
});

describe('RelayHttp.post retry sanitising', () => {
  it.each(['-5', '12abc', '', '1.5', ' 7'])('ignores Retry-After header %j', async (h) => {
    const { http } = setup([res(500, {}, { 'Retry-After': h })]);
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'server', code: 0, retryAfterSec: 0, status: 500 }));
  });
  it.each([-3, 2.5])('ignores body retryAfterSec %j', async (v) => {
    const { http } = setup([res(500, { retryAfterSec: v })]);
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'server', code: 0, retryAfterSec: 0, status: 500 }));
  });
  it('falls back to a valid header when the body value is invalid', async () => {
    const { http } = setup([res(500, { retryAfterSec: -3 }, { 'Retry-After': '9' })]);
    expect(await http.post('/p', {})).toEqual(fail({ kind: 'server', code: 0, retryAfterSec: 9, status: 500 }));
  });
  it('caps a huge resting wait at one day', async () => {
    const { http } = setup([res(503, { code: RESTING_CODE, retryAfterSec: 1e9 })]);
    await http.post('/p', {});
    expect(http.restingLeftSec()).toBeLessThanOrEqual(86_400);
    expect(http.restingLeftSec()).toBeGreaterThan(0);
  });
});

describe('RelayHttp.rest', () => {
  it('defaults to one hour with no retry time', () => {
    const { http } = setup([]);
    expect(http.restingLeftSec()).toBe(0);
    expect(http.rest(0)).toEqual({ kind: 'resting', retryAfterSec: 0 });
    expect(http.restingLeftSec()).toBe(3600);
  });
});

describe('RelayHttp.session', () => {
  it('mints, caches until expiry minus the skew, then re-mints', async () => {
    const { http, calls, clock } = setup([res(200, { session: 's1', expiresIn: 600 }), res(200, { session: 's2', expiresIn: 600 })]);
    expect(await http.session({ kind: 'guest' }, false)).toEqual(ok('s1'));
    expect(calls[0]).toMatchObject({ url: 'https://relay.test/session', body: '{"kind":"guest"}' });
    clock.t += 600_000 - SESSION_SKEW_MS - 1;
    expect(await http.session({}, false)).toEqual(ok('s1'));
    expect(calls).toHaveLength(1);
    clock.t += 1;
    expect(await http.session({}, false)).toEqual(ok('s2'));
  });
  it('force skips cache and store', async () => {
    const store = { load: () => 'kept', save: () => undefined, clear: () => undefined };
    const { http, calls } = setup([res(200, { session: 'new' })], { guestStore: store });
    expect(await http.session({}, true)).toEqual(ok('new'));
    expect(calls).toHaveLength(1);
  });
  it('uses the stored guest token without fetching, and saves a minted one with its ttl', async () => {
    const saved: [string, number][] = [];
    let kept: string | undefined = 'kept';
    const store = { load: () => kept, save: (v: string, t: number) => void saved.push([v, t]), clear: () => undefined };
    const first = setup([], { guestStore: store });
    expect(await first.http.session({}, false)).toEqual(ok('kept'));
    first.clock.t += 1e9;
    expect(await first.http.session({}, false)).toEqual(ok('kept')); // never expires in memory
    expect(first.calls).toHaveLength(0);
    kept = undefined;
    const second = setup([res(200, { session: 'fresh' })], { guestStore: store });
    expect(await second.http.session({}, false)).toEqual(ok('fresh'));
    expect(saved).toEqual([['fresh', 60_000]]); // default 60 s
  });
  it('rejects a missing or empty session as bad-response, and passes failures through', async () => {
    const { http } = setup([res(200, {}), res(200, { session: '' }), res(500, {})]);
    expect(await http.session({}, false)).toEqual(fail({ kind: 'bad-response' }));
    expect(await http.session({}, false)).toEqual(fail({ kind: 'bad-response' }));
    expect(await http.session({}, false)).toMatchObject({ ok: false, failure: { kind: 'server', status: 500 } });
  });
  it.each([-5, 0])('falls back to the 60 s default for expiresIn %d (one /session, ttl kept)', async (bad) => {
    const saved: [string, number][] = [];
    const store = { load: () => undefined, save: (v: string, t: number) => void saved.push([v, t]), clear: () => undefined };
    const { http, calls, clock } = setup([res(200, { session: 'a', expiresIn: bad }), res(200, { session: 'b', expiresIn: bad })], { guestStore: store });
    expect(await http.session({}, false)).toEqual(ok('a'));
    expect(await http.session({}, false)).toEqual(ok('a'));
    expect(calls).toHaveLength(1);
    expect(saved).toEqual([['a', 60_000]]);
    clock.t += 30_000 - 1; // 60 s ttl, skew capped at half
    expect(await http.session({}, false)).toEqual(ok('a'));
    clock.t += 1;
    expect(await http.session({}, false)).toEqual(ok('b'));
  });
  it('caps the skew at half a short ttl', async () => {
    const { http, calls, clock } = setup([res(200, { session: 'a', expiresIn: 20 }), res(200, { session: 'b', expiresIn: 20 })]);
    await http.session({}, false);
    clock.t += 9_999;
    expect(await http.session({}, false)).toEqual(ok('a'));
    clock.t += 1;
    expect(await http.session({}, false)).toEqual(ok('b'));
    expect(calls).toHaveLength(2);
  });
});

describe('RelayHttp.ticket', () => {
  const sess = (): FetchResponseLike => res(200, { session: 'S' });
  it('returns the wss url, posting with the bearer', async () => {
    const { http, calls } = setup([sess(), res(200, { ticket: 'T', url: 'wss://r.test/ws?t=T' })]);
    expect(await http.ticket()).toEqual(ok('wss://r.test/ws?t=T'));
    expect(calls[1]).toMatchObject({ url: 'https://relay.test/ticket' });
    expect(calls[1]?.headers['Authorization']).toBe('Bearer S');
    expect(calls[1]).not.toHaveProperty('body');
  });
  it('rejects a non-wss url or empty ticket as bad-response', async () => {
    const { http } = setup([sess(), res(200, { ticket: 'T', url: 'ws://x' }), res(200, { ticket: '', url: 'wss://x' }), res(200, { url: 'wss://x' })]);
    expect(await http.ticket()).toEqual(fail({ kind: 'bad-response' }));
    expect(await http.ticket()).toEqual(fail({ kind: 'bad-response' }));
    expect(await http.ticket()).toEqual(fail({ kind: 'bad-response' }));
  });
  it('re-mints one guest session after a 401 and clears the store', async () => {
    let cleared = 0;
    const store = { load: () => undefined, save: () => undefined, clear: () => { cleared++; } };
    const { http, calls } = setup([sess(), res(401, {}), res(200, { session: 'S2' }), res(200, { ticket: 'T', url: 'wss://ok' })], { guestStore: store });
    expect(await http.ticket()).toEqual(ok('wss://ok'));
    expect(cleared).toBe(1);
    expect(calls[3]?.headers['Authorization']).toBe('Bearer S2');
  });
  it('gives up after a second 401, and never re-mints when remint is false', async () => {
    const a = setup([sess(), res(401, {}), res(200, { session: 'S2' }), res(401, {})]);
    expect(await a.http.ticket()).toMatchObject({ ok: false, failure: { kind: 'server', status: 401 } });
    const b = setup([sess(), res(401, {})]);
    expect(await b.http.ticket(false, false)).toMatchObject({ ok: false, failure: { kind: 'server', status: 401 } });
    expect(b.calls).toHaveLength(2);
  });
  it('does not re-mint on other statuses and returns session failures untouched', async () => {
    const a = setup([sess(), res(403, {})]);
    expect(await a.http.ticket()).toMatchObject({ ok: false, failure: { status: 403 } });
    const b = setup([new Error('x')]);
    expect(await b.http.ticket()).toEqual(fail(NET));
  });
});
