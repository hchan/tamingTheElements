import { describe, expect, it } from 'vitest';
import { FakeRelay } from './fake-relay';
import { onlineConfig, parseOnlineUrl } from '../../game/net/ws/config';
import { friendlyMessage, OnlineClient, PROTOCOL_VERSION } from '../../game/net/ws/online-client';
import { decodeFrame, encodeFrame } from '../../game/net/ws/wire';
import type { OnlineEvent } from '../../game/net/ws/online-types';
import { ascii, BASE, BATCH, ctor, errorFrame, Harness, matchStart, pkt, reply, SESSION_ID, TestWs } from './fake-online-service';

describe('config', () => {
  it('keeps only the https base (the wss address comes from /ticket) and rejects the rest', () => {
    expect(parseOnlineUrl(BASE)).toEqual({ configured: true, httpUrl: BASE });
    expect(parseOnlineUrl(`${BASE}/`)).toMatchObject({ configured: true, httpUrl: BASE });
    for (const bad of [undefined, '', 'http://relay.example.invalid', 'relay.example.invalid', `${BASE}/x/y`, 5]) expect(parseOnlineUrl(bad).configured).toBe(false);
    expect(onlineConfig(undefined).configured).toBe(false);
  });
});

describe('OnlineClient', () => {
  it('happy path: session, ticket, socket, queue, match, frames through the relay, ping', async () => {
    const h = new Harness();
    h.svc.relay = new FakeRelay(h.clock, 1);
    const a = h.client();
    const b = h.client();
    const ra = a.c.connect();
    await h.flush();
    const rb = b.c.connect();
    await h.flush();
    const [okA, okB] = [await ra, await rb];
    expect(okA.ok && okB.ok).toBe(true);
    expect(h.svc.fetched).toEqual(['/session', '/ticket', '/session', '/ticket']);
    expect(new Set(h.svc.sockets.map((s) => s.url)).size).toBe(2);
    expect(h.svc.sockets[0]?.url).toBe('wss://relay.example.invalid/ws?ticket=t1');
    expect(h.svc.hellos).toEqual([{ ver: PROTOCOL_VERSION, resume: 0 }, { ver: PROTOCOL_VERSION, resume: 0 }]);
    h.svc.wire(h.svc.sockets[0] as TestWs, h.svc.sockets[1] as TestWs);

    expect(a.c.joinQueue() && b.c.joinQueue()).toBe(true);
    await h.flush();
    expect(a.events[0]).toEqual({ t: 'queue', waitingSec: 3 });
    const ma = a.events.find((e) => e.t === 'match');
    const mb = b.events.find((e) => e.t === 'match');
    expect(ma).toMatchObject({ slot: 0, seed: 0xabcdef01, inputDelay: 2, batchEvery: 1, resumed: false });
    expect(mb).toMatchObject({ slot: 1, seed: 0xabcdef01 });

    const ta = okA.ok ? okA.value : undefined;
    const tb = okB.ok ? okB.value : undefined;
    ta?.send(pkt(1));
    h.svc.relay.advance();
    expect(tb?.receive()).toEqual(pkt(1));
    await h.step(2000);
    h.svc.relay.advance();
    expect(ta?.rtts.length).toBe(1); // The FakeRelay answers the PING at once (0 ms on the virtual clock).
    expect(a.c.quality()).toBe('good');
    a.c.close();
    expect(a.events.at(-1)).toEqual({ t: 'closed', failure: undefined });
    expect(ta?.closed).toBe(true);
  });

  it('pings every 2 s and a PONG feeds the link grade', async () => {
    const h = new Harness();
    const { c } = h.client();
    const r = await Promise.all([c.connect(), h.flush()]);
    expect(r[0].ok).toBe(true);
    const ws = h.svc.sockets[0] as TestWs;
    await h.step(2000);
    const ping = ws.sent.map((m) => decodeFrame(m)).find((f) => f?.t === 'ping');
    expect(ping).toMatchObject({ t: 'ping' });
    h.clock.ms += 30;
    ws.serve(encodeFrame({ t: 'pong', nonce: ping?.t === 'ping' ? ping.nonce : -1 }));
    expect(c.rttMs()).toBe(30);
    expect(c.quality()).toBe('good');
    await h.step(2000);
    expect(ws.sent.filter((m) => m[0] === 0x60).length).toBe(2);
  });

  it('rooms: create gives a code, a bad code is refused locally, a server error leaves the link up', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    expect(c.createRoom()).toBe(true);
    expect(c.joinRoom('ab1')).toBe(false);
    expect(c.joinRoom(' ab 23 cd ')).toBe(true);
    await h.flush();
    expect(events[0]).toEqual({ t: 'room-created', code: 'AB23CD', ttlSec: 600 });
    const e = events[1];
    expect(e).toMatchObject({ t: 'error', failure: { kind: 'server', code: 6 } });
    expect(e?.t === 'error' ? friendlyMessage(e.failure) : '').toContain('room code');
    expect((h.svc.sockets[0] as TestWs).sent.at(-1)?.slice(1)).toEqual(Uint8Array.from(ascii('AB23CD')));
  });

  it('a refused ticket is retried once with a fresh ticket, never reused', async () => {
    const h = new Harness();
    h.svc.refuseSockets = 1;
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r.ok).toBe(true);
    expect(h.svc.fetched).toEqual(['/session', '/ticket', '/ticket']);
    expect(h.svc.sockets.map((s) => s.url.split('=')[1])).toEqual(['t1', 't2']);
  });

  it('a cached session within the skew margin of its expiry is minted again, an earlier one is reused', async () => {
    for (const [advance, sessions] of [[86_400_000 - 30_000, 2], [86_400_000 - 120_000, 1]] as const) {
      const h = new Harness();
      const { c } = h.client();
      await Promise.all([c.connect(), h.flush()]);
      h.clock.ms += advance;
      await Promise.all([c.connect(), h.flush()]);
      expect(h.svc.fetched.filter((p) => p === '/session').length, String(advance)).toBe(sessions);
    }
  });

  it('two refused tickets fail with a typed result', async () => {
    const h = new Harness();
    h.svc.refuseSockets = 2;
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r).toEqual({ ok: false, failure: { kind: 'network' } });
    expect(h.svc.sockets.length).toBe(2);
  });

  it('opens the url of the /ticket response unchanged, no ?ticket= appended', async () => {
    const h = new Harness();
    const { c } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    expect(h.svc.sockets[0]?.url).toBe('wss://relay.example.invalid/ws?ticket=t1');
    expect(h.svc.sockets[0]?.url.split('ticket=').length).toBe(2);
  });

  it('a ticket response whose url is missing or not wss:// is a server fault, and no socket opens', async () => {
    for (const url of [undefined, '', 'ws://relay.example.invalid/ws?ticket=t1', 'https://relay.example.invalid/ws', 5]) {
      const h = new Harness();
      const deps = h.deps(true, { fetch: (u) => Promise.resolve(reply(200, u.endsWith('/session') ? { session: 's', expiresIn: 60 } : { ticket: 't1', url })) });
      const r = await new OnlineClient(deps).connect();
      expect(r, String(url)).toEqual({ ok: false, failure: { kind: 'bad-response' } });
      expect(h.svc.sockets.length).toBe(0);
    }
  });

  it('any failure before WELCOME gets one fresh ticket, even an ERROR frame (ticket-invalid is never sent by v3)', async () => {
    const h = new Harness();
    const first = h.svc.onFrame.bind(h.svc);
    let n = 0;
    h.svc.onFrame = (ws, b) => {
      if (b[0] === 0x01 && n++ === 0) { ws.serve(errorFrame(0x000c)); ws.drop(4012); return; }
      first(ws, b);
    };
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r.ok).toBe(true);
    expect(h.svc.fetched).toEqual(['/session', '/ticket', '/ticket']);
  });

  it('a second pre-WELCOME failure is a failed attempt, not a third try', async () => {
    const h = new Harness();
    h.svc.onFrame = (ws) => { ws.serve(errorFrame(0x000c)); ws.drop(4012); };
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r).toEqual({ ok: false, failure: { kind: 'server', code: 0x000c, retryAfterSec: 0, status: 0 } });
    expect(h.svc.sockets.length).toBe(2);
  });

  it('with no ERROR frame the close code is only a hint: 4011 means resting, an unknown code is a network drop', async () => {
    const a = new Harness();
    a.svc.onFrame = (ws) => { ws.drop(4011); };
    const ra = await Promise.all([a.client().c.connect(), a.flush()]);
    expect(ra[0]).toEqual({ ok: false, failure: { kind: 'resting', retryAfterSec: 0 } });
    expect(a.svc.sockets.length).toBe(1);
    const b = new Harness();
    b.svc.onFrame = (ws) => { ws.drop(4004); };
    const rb = await Promise.all([b.client().c.connect(), b.flush()]);
    expect(rb[0]).toEqual({ ok: false, failure: { kind: 'network' } });
    expect(b.svc.sockets.length).toBe(2);
  });

  it('the ERROR frame wins over a different close code: frame 0x000b then close 1006 still ends as resting', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    const ws = h.svc.sockets[0] as TestWs;
    ws.serve(errorFrame(0x000b, 90));
    ws.drop(1006);
    await h.step(30_000);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'resting', retryAfterSec: 90 } });
    expect(h.svc.fetched).toEqual(['/session', '/ticket']);
  });

  it('a binary message (or non-base64 text) from the server is counted as malformed and ignored', async () => {
    const h = new Harness();
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    const ws = h.svc.sockets[0] as TestWs;
    ws.emit('message', { data: new Uint8Array([0x30, 1, 0]).buffer });
    ws.emit('message', { data: '!!!!' });
    expect(r.ok && r.value.malformed).toBe(2);
  });

  it('asks every socket for ArrayBuffer messages (a Blob would be decoded asynchronously and reorder frames)', async () => {
    const h = new Harness();
    const { c } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    expect((h.svc.sockets[0] as TestWs & { binaryType?: string }).binaryType).toBe('arraybuffer'); // the contract value, not the constant
  });

  it('has binaryType arraybuffer on the socket before the first message is handled', async () => {
    const h = new Harness();
    const seen: unknown[] = [];
    const deps = h.deps(true, { WebSocket: ctor((url) => {
      const ws = h.svc.makeSocket(url) as TestWs & { binaryType?: string };
      const emit = ws.emit.bind(ws);
      ws.emit = (type, ev): void => { if (type === 'message') seen.push(ws.binaryType); emit(type, ev); };
      return ws;
    }) });
    const [r] = await Promise.all([new OnlineClient(deps).connect(), h.flush()]);
    expect(r.ok).toBe(true);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((b) => b === 'arraybuffer')).toBe(true);
  });

  it('an expired ticket (older than 60 s) is refused by the service', async () => {
    const h = new Harness();
    const deps = h.deps(true, { WebSocket: ctor((url) => { h.clock.ms += 61_000; return h.svc.makeSocket(url); }) });
    const c = new OnlineClient(deps);
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r.ok).toBe(false);
  });

  it('a reconnect after a server failure with retryAfterSec waits at least that long (capped at BACKOFF_MAX_MS)', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    h.svc.httpStatus = 429;
    h.svc.httpRetry = 10;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(0);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(1);
    h.svc.httpStatus = 200;
    await h.step(9_000);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(1);
    await h.step(1_000);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(2);
    expect(events.at(-1)).toEqual({ t: 'reconnected', resumed: true });
  });

  it('in a match, a hint longer than the relay grace is still waited out: the last try does not jump it', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).serve(matchStart(1));
    h.svc.httpStatus = 429;
    h.svc.httpRetry = 12;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(0);
    h.svc.httpStatus = 200;
    await h.step(11_900);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(1);
    await h.step(100);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(2);
  });

  it('reconnects with backoff, a new ticket each time, the old session id, and the seq continues', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    const t = r.ok ? r.value : undefined;
    c.joinQueue();
    c.createRoom();
    h.svc.matchNo = 1;
    (h.svc.sockets[0] as TestWs).serve(matchStart(1));
    t?.send(BATCH);
    t?.send(BATCH);
    h.svc.refuseSockets = 4;
    const start = h.clock.ms;
    (h.svc.sockets[0] as TestWs).drop(1006);
    expect(t?.closed).toBe(false);
    await h.step(0);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(1);
    await h.step(1000);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(2);
    await h.step(2000);
    expect(events.filter((e) => e.t === 'reconnecting').length).toBe(3);
    expect(events.at(-2)).toMatchObject({ t: 'match', resumed: true });
    expect(events.at(-1)).toEqual({ t: 'reconnected', resumed: true });
    expect(h.clock.ms - start).toBe(3000);
    expect(h.svc.hellos.at(-1)).toEqual({ ver: PROTOCOL_VERSION, resume: SESSION_ID });
    expect(h.svc.fetched.filter((p) => p === '/ticket').length).toBe(6);
    (h.svc.sockets.at(-1) as TestWs).serve(matchStart(1)); // A duplicate MATCH_START after a resume resets nothing.
    t?.send(BATCH);
    const batches = h.svc.sockets.flatMap((s) => s.sent).filter((m) => m[0] === 0x40).map((m) => new DataView(m.buffer).getUint32(1));
    expect(batches).toEqual([0, 1, 2]);
    expect(events.filter((e) => e.t === 'match').map((e) => (e as { resumed: boolean }).resumed)).toEqual([false, true, true]);
  });

  it('close() during a backoff wait cancels the pending timer and emits one closed event', async () => {
    const h = new Harness();
    const pending = new Set<number>();
    let nextId = 0;
    const after = (ms: number, fn: () => void): (() => void) => {
      const id = nextId++;
      pending.add(id);
      const cancel = h.after(ms, () => { pending.delete(id); fn(); });
      return () => { pending.delete(id); cancel(); };
    };
    const c = new OnlineClient(h.deps(true, { after }));
    const events: { t: string }[] = [];
    c.onEvent = (e) => { events.push(e); };
    await Promise.all([c.connect(), h.flush()]);
    h.svc.refuseSockets = 4;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(0);
    await h.step(0);
    c.close();
    await h.flush();
    expect(pending.size).toBe(0);
    expect(events.filter((e) => e.t === 'closed').length).toBe(1);
  });

  it('a throwing onEvent during reconnect ends the client with a network closed event, no unhandled rejection', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    const inner = c.onEvent;
    c.onEvent = (e) => {
      if (e.t === 'reconnecting') throw new Error('boom');
      inner(e);
    };
    const unhandled: unknown[] = [];
    const on = (r: unknown): void => { unhandled.push(r); };
    process.on('unhandledRejection', on);
    try {
      (h.svc.sockets[0] as TestWs).drop(1006);
      await h.step(0);
      await h.flush();
      await new Promise<void>((r) => setImmediate(r));
    } finally {
      process.off('unhandledRejection', on);
    }
    expect(unhandled).toEqual([]);
    expect(events.at(-1)).toMatchObject({ t: 'closed', failure: { kind: 'network' } });
  });

  it('close() while connect() is still dialling: connect fails, no socket survives, one closed event', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    const r = c.connect();
    c.close();
    await h.flush();
    expect((await r).ok).toBe(false);
    expect(h.svc.sockets.every((s) => s.readyState === 3)).toBe(true);
    expect(events.filter((e) => e.t === 'closed')).toEqual([{ t: 'closed', failure: undefined }]);
  });

  it('close() while the /ticket fetch is pending: no socket opens, no HELLO, one closed event', async () => {
    const h = new Harness();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    const base = h.svc.fetch;
    const c = new OnlineClient(h.deps(true, { fetch: async (u, i) => { if (u.endsWith('/ticket')) await gate; return base(u, i); } }));
    const events: OnlineEvent[] = [];
    c.onEvent = (e) => { events.push(e); };
    const r = c.connect();
    await h.flush();
    c.close();
    release();
    await h.flush();
    expect((await r).ok).toBe(false);
    expect(h.svc.sockets.length).toBe(0);
    expect(h.svc.hellos).toEqual([]);
    expect(events.filter((e) => e.t === 'closed').length).toBe(1);
  });

  it('close() while a reconnect ticket is pending: no HELLO with the old session id reaches the relay', async () => {
    const h = new Harness();
    let release: () => void = () => undefined;
    let hold = false;
    const gate = new Promise<void>((r) => { release = r; });
    const base = h.svc.fetch;
    const c = new OnlineClient(h.deps(true, { fetch: async (u, i) => { if (hold && u.endsWith('/ticket')) await gate; return base(u, i); } }));
    await Promise.all([c.connect(), h.flush()]);
    const hellos = h.svc.hellos.length;
    hold = true;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(0);
    c.close();
    release();
    await h.flush();
    await h.step(5000);
    expect(h.svc.hellos.length).toBe(hellos);
    expect(h.svc.hellos.some((x) => x.resume !== 0)).toBe(false);
  });

  it('close() after the socket opens but before WELCOME: connect fails, the socket is closed, one closed event', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    const r = c.connect();
    for (let i = 0; i < 200 && h.svc.sockets.length === 0; i++) await Promise.resolve();
    expect(h.svc.sockets.length).toBe(1);
    c.close();
    await h.flush();
    expect((await r).ok).toBe(false);
    expect(h.svc.sockets.every((s) => s.readyState === 3)).toBe(true);
    expect(events.filter((e) => e.t === 'closed').length).toBe(1);
  });
});
