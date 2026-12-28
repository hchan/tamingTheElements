import { describe, expect, it, vi } from 'vitest';
import { HTTP_TIMEOUT_MS, LAST_TRY_GAP_MS, MATCH_ATTEMPT_MS, MIN_CUT_ATTEMPT_MS, matchAttemptMs } from '../../game/net/ws/attempt-limit';
import { LAST_TRY_LEAD_MS } from '../../game/net/ws/close-failure';
import { friendlyMessage, OnlineClient } from '../../game/net/ws/online-client';
import { HELLO_TIMEOUT_MS } from '../../game/net/ws/online-client-handshake';
import { MATCH_GRACE_MS } from '../../game/net/ws/online-client-parts';
import type { FetchLike, OnlineEvent, OnlineResult } from '../../game/net/ws/online-types';
import { Harness, matchStart, reply, TestWs } from './fake-online-service';

/** Which step of a try gives no answer. */
type Hang = 'session' | 'ticket' | 'body' | 'socket' | 'welcome';
const HANGS: readonly Hang[] = ['session', 'ticket', 'body', 'socket', 'welcome'];

/** A service whose next `left` steps of `kind` never answer; `held` then delivers what was held back. */
function stalling(h: Harness): { kind: Hang | undefined; left: number; readonly held: (() => void)[]; readonly pending: Set<number>; client: () => { c: OnlineClient; events: OnlineEvent[] } } {
  const held: (() => void)[] = [];
  const pending = new Set<number>();
  const s = { kind: undefined as Hang | undefined, left: 0, held, pending, client };
  const stalls = (kind: Hang): boolean => {
    if (s.kind !== kind || s.left === 0) return false;
    s.left--;
    return true;
  };
  const accept = h.svc.accept.bind(h.svc);
  h.svc.accept = (ws) => { if (stalls('socket')) held.push(() => { ws.emit('open'); }); else accept(ws); };
  const onFrame = h.svc.onFrame.bind(h.svc);
  h.svc.onFrame = (ws, b) => { if (b[0] === 0x01 && stalls('welcome')) held.push(() => { onFrame(ws, b); }); else onFrame(ws, b); };
  const fetch: FetchLike = (u, i) => {
    const path = u.endsWith('/ticket') ? 'ticket' : 'session';
    if (stalls(path)) return new Promise((resolve) => { held.push(() => { void h.svc.fetch(u, i).then(resolve); }); });
    if (path === 'ticket' && stalls('body')) {
      return h.svc.fetch(u, i).then((r) => ({
        status: r.status,
        headers: r.headers,
        json: () => new Promise((resolve) => { held.push(() => { void r.json().then(resolve); }); }),
      }));
    }
    return h.svc.fetch(u, i);
  };
  let nextId = 0;
  const after = (ms: number, fn: () => void): (() => void) => {
    const id = nextId++;
    pending.add(id);
    const cancel = h.after(ms, () => { pending.delete(id); fn(); });
    return () => { pending.delete(id); cancel(); };
  };
  function client(): { c: OnlineClient; events: OnlineEvent[] } {
    const c = new OnlineClient(h.deps(true, { fetch, after }));
    const events: OnlineEvent[] = [];
    c.onEvent = (e) => { events.push(e); };
    return { c, events };
  }
  return s;
}

/** Past this a first connection has failed whatever step hangs: a socket is tried twice. */
const FIRST_MS = Math.max(HTTP_TIMEOUT_MS, 2 * HELLO_TIMEOUT_MS);

describe('OnlineClient: a step that never answers (online-stalled-try-moves-on-1227)', () => {
  it.each(HANGS)('first connection, %s hangs: a network failure, never an endless wait, and the retry works', async (kind) => {
    const h = new Harness();
    const s = stalling(h);
    const { c } = s.client();
    s.kind = kind;
    s.left = 2;
    let got: OnlineResult<unknown> | undefined;
    void c.connect().then((r) => { got = r; });
    await h.step(FIRST_MS);
    expect(got).toEqual({ ok: false, failure: { kind: 'network' } });
    expect(friendlyMessage({ kind: 'network' })).toContain('try again');
    expect(h.svc.sockets.every((w) => w.readyState === 3)).toBe(true);
    s.left = 0;
    const [again] = await Promise.all([c.connect(), h.flush()]);
    expect(again.ok).toBe(true);
  });

  /** A client in a running match whose link has just dropped, with the next `left` steps of `kind` hanging. */
  async function dropped(kind: Hang, left: number): Promise<{ h: Harness; s: ReturnType<typeof stalling>; c: OnlineClient; events: OnlineEvent[] }> {
    const h = new Harness();
    const s = stalling(h);
    const { c, events } = s.client();
    await Promise.all([c.connect(), h.flush()]);
    h.svc.matchNo = 1;
    (h.svc.sockets[0] as TestWs).serve(matchStart(1));
    s.kind = kind;
    s.left = left;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(0);
    return { h, s, c, events };
  }
  const reconnected = (events: readonly OnlineEvent[]): boolean => events.some((e) => e.t === 'reconnected' && e.resumed);
  const live = (h: Harness): number => h.svc.sockets.filter((w) => w.readyState !== 3).length;

  it.each(['ticket', 'body', 'socket', 'welcome'] as const)('in a match, %s hangs once: the next try is back inside the grace, and the late answer does nothing', async (kind) => {
    const { h, s, events } = await dropped(kind, 1);
    await h.step(MATCH_GRACE_MS - LAST_TRY_LEAD_MS);
    expect(reconnected(events)).toBe(true);
    expect(events.some((e) => e.t === 'closed')).toBe(false);
    const before = { events: events.length, sockets: h.svc.sockets.length, hellos: h.svc.hellos.length };
    for (const release of s.held.splice(0)) release();
    await h.flush();
    expect({ events: events.length, sockets: h.svc.sockets.length, live: live(h) }).toEqual({ events: before.events, sockets: before.sockets, live: 1 });
    // A held HELLO reaches the fake service now; a late 'open' sends none.
    expect(h.svc.hellos.length).toBe(before.hellos + (kind === 'welcome' ? 1 : 0));
  });

  it('a late 401 of an abandoned ticket request keeps the guest session', async () => {
    const h = new Harness();
    let refuse: (() => void) | undefined;
    const clear = vi.fn();
    const c = new OnlineClient(h.deps(true, {
      fetch: (u, i) => (u.endsWith('/ticket') && !refuse ? new Promise((resolve) => { refuse = () => { resolve(reply(401, {})); }; }) : h.svc.fetch(u, i)),
      guestStore: { load: () => undefined, save: () => undefined, clear },
    }));
    void c.connect();
    await h.step(HTTP_TIMEOUT_MS);
    refuse?.();
    await h.step(0);
    expect(clear).not.toHaveBeenCalled();
    expect(h.svc.fetched).toEqual(['/session']);
  });

  it('the abandoned request is aborted, so the browser drops it', async () => {
    const h = new Harness();
    let signal: AbortSignal | undefined;
    const c = new OnlineClient(h.deps(true, { fetch: (_u, i) => { signal = i.signal; return new Promise(() => undefined); } }));
    void c.connect();
    await h.step(HTTP_TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    await h.step(1);
    expect(signal?.aborted).toBe(true);
  });

  it('every try hangs: tries stay bounded and the match ends in words', async () => {
    const { h, events } = await dropped('ticket', 100);
    await h.step(MATCH_GRACE_MS + 2 * MATCH_ATTEMPT_MS);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'network' } });
    expect(events.filter((e) => e.t === 'reconnecting').length).toBeLessThanOrEqual(3);
  });

  it('a try that hangs late is cut so that the last try still starts before the grace ends', async () => {
    const h = new Harness();
    const s = stalling(h);
    const { c, events } = s.client();
    await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).serve(matchStart(1));
    h.svc.httpStatus = 500;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(6000); // tries at 0, 1 and 3 s have failed at once
    h.svc.httpStatus = 200;
    s.kind = 'ticket';
    s.left = 1; // the try at 7 s hangs
    await h.step(MATCH_GRACE_MS - LAST_TRY_LEAD_MS - 6000);
    expect(reconnected(events)).toBe(true);
  });

  it.each(HANGS)('close() while %s hangs: connect fails at once, no timer is left and nothing happens later', async (kind) => {
    const h = new Harness();
    const s = stalling(h);
    const { c, events } = s.client();
    s.kind = kind;
    s.left = 1;
    let got: OnlineResult<unknown> | undefined;
    void c.connect().then((r) => { got = r; });
    await h.step(0);
    expect(s.held.length).toBe(1);
    c.close();
    await h.flush();
    expect(got?.ok).toBe(false);
    expect(s.pending.size).toBe(0);
    const sockets = h.svc.sockets.length;
    for (const release of s.held.splice(0)) release();
    await h.step(FIRST_MS);
    expect(h.svc.sockets.length).toBe(sockets);
    expect(live(h)).toBe(0);
    expect(events).toEqual([{ t: 'closed', failure: undefined }]);
  });

  it('close() while a match rejoin hangs: the loop ends and no timer is left', async () => {
    const { h, s, c, events } = await dropped('welcome', 1);
    c.close();
    await h.flush();
    expect(s.pending.size).toBe(0);
    expect(live(h)).toBe(0);
    expect(events.filter((e) => e.t === 'closed').length).toBe(1);
  });

  it.each(['first connection', 'match rejoin'])('a slow but working %s gets through on its one socket', async (which) => {
    const h = new Harness();
    const rejoin = which === 'match rejoin';
    // Most of the limit, split between the ticket and the WELCOME.
    const ticketMs = rejoin ? MATCH_ATTEMPT_MS / 2 : HTTP_TIMEOUT_MS - 500;
    const welcomeMs = rejoin ? MATCH_ATTEMPT_MS / 2 - 200 : HELLO_TIMEOUT_MS - 500;
    let slow = !rejoin;
    const later = <T>(ms: number, v: () => Promise<T>): Promise<T> => new Promise((resolve) => { h.after(ms, () => { void v().then(resolve); }); });
    const onFrame = h.svc.onFrame.bind(h.svc);
    h.svc.onFrame = (ws, b) => { if (slow && b[0] === 0x01) h.after(welcomeMs, () => { onFrame(ws, b); }); else onFrame(ws, b); };
    const c = new OnlineClient(h.deps(true, { fetch: (u, i) => (slow && u.endsWith('/ticket') ? later(ticketMs, () => h.svc.fetch(u, i)) : h.svc.fetch(u, i)) }));
    let ok = false;
    const first = c.connect().then((r) => { ok = r.ok; });
    if (rejoin) {
      await h.step(0);
      await first;
      (h.svc.sockets[0] as TestWs).serve(matchStart(1));
      slow = true;
      (h.svc.sockets[0] as TestWs).drop(1006);
    }
    await h.step(ticketMs + welcomeMs);
    expect(ok).toBe(true);
    expect(h.svc.sockets.length).toBe(rejoin ? 2 : 1);
    expect(h.svc.sockets.at(-1)?.readyState).toBe(1);
  });

  it('the limit of a rejoin try makes way for the last try, and two hung tries end inside the grace', () => {
    const lastTry = MATCH_GRACE_MS - LAST_TRY_LEAD_MS;
    expect(matchAttemptMs(0, lastTry)).toBe(MATCH_ATTEMPT_MS);
    expect(2 * MATCH_ATTEMPT_MS).toBeLessThan(lastTry);
    expect(matchAttemptMs(7000, lastTry)).toBe(lastTry - LAST_TRY_GAP_MS - 7000);
    expect(matchAttemptMs(lastTry - MIN_CUT_ATTEMPT_MS, lastTry)).toBe(MATCH_ATTEMPT_MS); // close enough to be the last try
    expect(matchAttemptMs(lastTry, lastTry)).toBe(MATCH_ATTEMPT_MS);
  });
});
