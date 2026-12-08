import { describe, expect, it } from 'vitest';
import { DEFAULT_RESTING_SEC, friendlyMessage, OnlineClient, type FetchLike, type OnlineEvent } from '../../game/net/ws/online-client';
import { BASE, ctor, errorFrame, Harness, matchStart, reply, resultAck, TestWs } from './fake-online-service';

describe('OnlineClient service states', () => {
  it('wraps the matchId 255 to 1: the next match plays', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    const w = h.svc.sockets[0] as TestWs;
    w.serve(matchStart(0, 255));
    w.serve(resultAck(255));
    w.serve(matchStart(0, 1));
    expect(events.flatMap((e) => (e.t === 'match' ? [[e.matchId, e.resumed]] : []))).toEqual([[255, false], [1, false]]);
  });

  it('ERROR busy 0x0005 (queue cap) is an event and the link stays up', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).serve(errorFrame(0x0005));
    expect(events.at(-1)).toMatchObject({ t: 'error', failure: { kind: 'server', code: 5 } });
    expect(events.some((e) => e.t === 'closed')).toBe(false);
  });

  it('a takeover closes the old socket with 1000: not an error and no reconnect or end', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(0);
    await h.step(1000);
    const n = h.svc.sockets.length;
    (h.svc.sockets[0] as TestWs).emit('close', { code: 1000 });
    await h.step(5000);
    expect(h.svc.sockets.length).toBe(n);
    expect(events.some((e) => e.t === 'closed' || e.t === 'error')).toBe(false);
  });

  it('joining the queue again also ends the in-match state', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).serve(matchStart(0, 1));
    c.createRoom();
    h.svc.refuseSockets = 999;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(30_000);
    expect(events.some((e) => e.t === 'closed')).toBe(false);
  });

  it('gives up after the grace and tells the transport', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).serve(matchStart(0));
    h.svc.refuseSockets = 99;
    h.svc.refuseCode = 1001; // redials fail without 1006: stays a plain network failure
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(30_000);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'network' } });
    expect(r.ok && r.value.closed).toBe(true);
  });

  it('repeated 1006 closes that never recover end as unstable-link with its own player message', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    const w = h.svc.sockets[0] as TestWs;
    h.svc.refuseSockets = 99;
    w.drop(1006);
    w.emit('close', { code: 1006 }); // the old socket is still current while the redial is pending: a second abnormal close
    await h.step(70_000);
    const last = events.at(-1);
    expect(last).toEqual({ t: 'closed', failure: { kind: 'unstable-link' } });
    const text = friendlyMessage({ kind: 'unstable-link' });
    expect(text).toContain('connection keeps dropping');
    expect(text).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('one 1006 drop plus 1006 closes of failed redials also end as unstable-link', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    await Promise.all([c.connect(), h.flush()]);
    h.svc.refuseSockets = 99;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(70_000);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'unstable-link' } });
  });

  it('kill switch over HTTP: resting, and no request before the wait is over', async () => {
    const h = new Harness();
    h.svc.httpStatus = 503;
    h.svc.httpRetry = 120;
    const { c } = h.client();
    expect(await c.connect()).toEqual({ ok: false, failure: { kind: 'resting', retryAfterSec: 120 } });
    h.svc.httpStatus = 200;
    await h.step(60_000);
    const again = await c.connect();
    expect(again).toMatchObject({ ok: false, failure: { kind: 'resting', retryAfterSec: 60 } });
    expect(h.svc.fetched).toEqual(['/session']);
    expect(h.svc.sockets.length).toBe(0);
  });

  it('resting is decided by the body code 0x000B, not by the status: a 503 without that code is a server failure and does not start the rest', async () => {
    for (const body of [{}, { code: 0x0c, retryAfterSec: 30 }]) {
      const h = new Harness();
      const deps = h.deps(true, { fetch: () => Promise.resolve(reply(503, body)) });
      const c = new OnlineClient(deps);
      const r = await c.connect();
      expect(r, JSON.stringify(body)).toMatchObject({ ok: false, failure: { kind: 'server', status: 503 } });
      const again = await c.connect(); // Not resting: a second attempt still goes out.
      expect(again, JSON.stringify(body)).toMatchObject({ ok: false, failure: { kind: 'server' } });
    }
  });

  it('a 401 on /ticket during a reconnect does not mint a new guest subject: the resume ends with the server failure', async () => {
    const h = new Harness();
    let denyTickets = false;
    const deps = h.deps(true, { fetch: (url, init) => (denyTickets && url.endsWith('/ticket') ? Promise.resolve(reply(401, { code: 4 })) : h.svc.fetch(url, init)) });
    const c = new OnlineClient(deps);
    const events: OnlineEvent[] = [];
    c.onEvent = (e) => { events.push(e); };
    await Promise.all([c.connect(), h.flush()]);
    (h.svc.sockets[0] as TestWs).serve(matchStart(0));
    denyTickets = true;
    (h.svc.sockets[0] as TestWs).drop(1006);
    await h.step(30_000);
    expect(h.svc.fetched.filter((u) => u === '/session').length).toBe(1);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'server', code: 4, retryAfterSec: 0, status: 401 } });
  });

  it('a 401 on /ticket at the first connect still gets one fresh guest session', async () => {
    const h = new Harness();
    let denied = 0;
    const deps = h.deps(true, { fetch: (url, init) => (url.endsWith('/ticket') && denied++ === 0 ? Promise.resolve(reply(401, { code: 4 })) : h.svc.fetch(url, init)) });
    const c = new OnlineClient(deps);
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r.ok).toBe(true);
    expect(h.svc.fetched.filter((u) => u === '/session').length).toBe(2);
  });

  it('resting with no time means one hour, in words', () => {
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 0 })).toContain('1 h');
    expect(DEFAULT_RESTING_SEC).toBe(3600);
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 300 })).toContain('5 min');
  });

  it('kill switch in a frame: event, then close 4011 ends without reconnect', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    const ws = h.svc.sockets[0] as TestWs;
    ws.serve(errorFrame(0x000b, 0));
    expect(events.at(-1)).toEqual({ t: 'resting', failure: { kind: 'resting', retryAfterSec: 0 } });
    expect(r.ok && r.value.lastError?.code).toBe(0x000b);
    ws.drop(4011);
    await h.step(30_000);
    expect(events.at(-1)).toEqual({ t: 'closed', failure: { kind: 'resting', retryAfterSec: 0 } });
    expect(h.svc.fetched).toEqual(['/session', '/ticket']);
    expect((await c.connect()).ok).toBe(false);
  });

  it('version mismatch: update needed, no retry', async () => {
    const h = new Harness();
    h.svc.serverVer = 2;
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r).toEqual({ ok: false, failure: { kind: 'update-needed' } });
    expect(h.svc.sockets.length).toBe(1);
    expect(friendlyMessage({ kind: 'update-needed' })).toMatch(/reload/i);
  });

  it('a WELCOME with another version is also update needed', async () => {
    const h = new Harness();
    h.svc.welcomeVer = 9;
    const { c } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    expect(r).toEqual({ ok: false, failure: { kind: 'update-needed' } });
  });

  it('not configured: clean result, no network, no Steam url', async () => {
    const h = new Harness();
    const c = new OnlineClient(h.deps(false));
    expect(await c.connect()).toEqual({ ok: false, failure: { kind: 'not-configured' } });
    expect(c.steamStartUrl()).toBeUndefined();
    expect((await c.signInWithSteam('x')).ok).toBe(false);
    expect(h.svc.fetched).toEqual([]);
    expect(c.joinQueue()).toBe(false);
  });

  it('malformed server frames are ignored and counted by the transport', async () => {
    const h = new Harness();
    const { c, events } = h.client();
    const [r] = await Promise.all([c.connect(), h.flush()]);
    const ws = h.svc.sockets[0] as TestWs;
    ws.serve(Uint8Array.of(0x30, 1, 2)); // MATCH_START too short
    ws.serve(Uint8Array.of(0x21, 0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0, 5)); // room code with 0
    ws.serve(Uint8Array.of(0x23, 7));
    ws.serve(Uint8Array.of(0xee));
    ws.serve(new Uint8Array(0));
    ws.emit('message', { data: 'text' });
    ws.emit('message', { data: undefined });
    expect(events).toEqual([]);
    expect(r.ok && r.value.malformed).toBe(7);
    expect(ws.readyState).toBe(1);
  });

  it('network errors never throw', async () => {
    const h = new Harness();
    const reject: FetchLike = () => Promise.reject(new Error('offline'));
    expect(await new OnlineClient(h.deps(true, { fetch: reject })).connect()).toEqual({ ok: false, failure: { kind: 'network' } });
    const badJson: FetchLike = () => Promise.resolve({ status: 200, headers: { get: () => null }, json: () => Promise.reject(new Error('not json')) });
    expect(await new OnlineClient(h.deps(true, { fetch: badJson })).connect()).toEqual({ ok: false, failure: { kind: 'bad-response' } });
    const wrong: FetchLike = () => Promise.resolve(reply(200, { session: 5 }));
    expect(await new OnlineClient(h.deps(true, { fetch: wrong })).connect()).toEqual({ ok: false, failure: { kind: 'bad-response' } });
    const server: FetchLike = () => Promise.resolve(reply(500, { error: 'internal', code: 12, retryAfterSec: 3 }));
    expect(await new OnlineClient(h.deps(true, { fetch: server })).connect()).toEqual({ ok: false, failure: { kind: 'server', code: 12, retryAfterSec: 3, status: 500 } });
    const noWs = h.deps(true, { WebSocket: ctor(() => { throw new Error('blocked'); }) });
    expect(await new OnlineClient(noWs).connect()).toEqual({ ok: false, failure: { kind: 'network' } });
    expect(friendlyMessage({ kind: 'network' })).not.toContain('relay.example');
  });

  it('a silent server times out', async () => {
    const h = new Harness();
    const mute = h.deps(true, { WebSocket: ctor((url) => { const w = new TestWs(url, h.svc); w.send = () => undefined; return w; }) });
    const p = new OnlineClient(mute).connect();
    await h.step(11_000);
    await h.step(11_000);
    expect(await p).toEqual({ ok: false, failure: { kind: 'network' } });
  });

  it('Steam: start url and a one-time code exchange', async () => {
    const h = new Harness();
    const c = new OnlineClient(h.deps());
    expect(c.steamStartUrl()).toBe(`${BASE}/auth/openid/start`);
    expect(await c.signInWithSteam('one-time')).toEqual({ ok: true, value: true });
    const bodies: string[] = [];
    const spy: FetchLike = (u, i) => { bodies.push(i.body ?? ''); return h.svc.fetch(u, i); };
    const c2 = new OnlineClient(h.deps(true, { fetch: spy }));
    await c2.signInWithSteam('one-time');
    expect(bodies).toEqual(['{"kind":"steam","code":"one-time"}']);
    const p = c.connect();
    await h.flush();
    expect(await p).toMatchObject({ ok: true });
    expect(h.svc.fetched).toEqual(['/session', '/session', '/ticket']);
  });
});
