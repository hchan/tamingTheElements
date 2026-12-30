import { afterEach, describe, expect, it } from 'vitest';
import { BASE } from '../fake-online-service';
import { CONF, runConformanceCli, type WsConformanceDeps } from './conformance-ws-adapter';
import { DELIVERY_CAP_MS, LOCAL_HTTP_SCHEME, LOCAL_WS_SCHEME, LOOPBACK_HOST } from './constants';
import type { RelayOptions } from '../../../core/relay/core';
import { startWsServer, type Delivery, type WsServer } from './server';

/** The relay:conformance runner against the in-process RelayCore server: no real backend, loopback only. Real timers, short waits. */

/**
 * [choice] Wait for an expected frame, real ms. A wait only costs its full length when a case fails, so it is generous: the 1900-file unit
 * run starves this worker and 3000 ms timed out two cases (PC job raw-20261211-042758-unit-8cbae4). Settle stays short (loopback).
 */
/** [choice] Test-only: every second client frame leaves its socket this many real ms late, modelling a starved worker. Wider than the few ms two sends need to cross. */
const LAG_MS = 15;
let lagOn = false;
/** [choice] Test-only: a socket's close leaves this many real ms late, longer than the next case needs to connect and join on loopback. */
const CLOSE_LAG_MS = 250;
let closeLagOn = false;
let sentN = 0;

const FAST = ['--timeout-ms', '30000', '--settle-ms', '30', '--json'] as const;

let srv: WsServer | undefined;
afterEach(async () => {
  lagOn = false;
  closeLagOn = false;
  await srv?.close();
  srv = undefined;
});

/** Maps the service address to the local server; any other host throws, so no real network is reachable. */
function localDeps(s: WsServer): WsConformanceDeps {
  sentN = 0;
  const map = (url: string, scheme: string): string => {
    const u = new URL(url);
    if (u.host !== new URL(BASE).host) throw new Error('only the service host is reachable');
    return `${scheme}://${LOOPBACK_HOST}:${String(s.port)}${u.pathname}${u.search}`;
  };
  class Local extends WebSocket {
    constructor(url: string) { super(map(url, LOCAL_WS_SCHEME)); }
    override send(data: Parameters<WebSocket['send']>[0]): void {
      if (this.readyState === WebSocket.OPEN) sentN++;
      const lag = lagOn && sentN % 2 === 0 ? LAG_MS : 0;
      if (lag === 0) super.send(data); else setTimeout(() => { super.send(data); }, lag);
    }
    override close(code?: number, reason?: string): void {
      if (closeLagOn) setTimeout(() => { super.close(code, reason); }, CLOSE_LAG_MS); else super.close(code, reason);
    }
  }
  /** Resolves when `done` holds (checked on every server change) and the server's handlers have finished; gives up after the hang guard. */
  const serverHas = (done: () => boolean): Promise<void> => new Promise<void>((resolve) => {
    let off: () => void = () => undefined;
    const cap = setTimeout(() => { off(); resolve(); }, DELIVERY_CAP_MS);
    const check = (): void => {
      if (!done()) return;
      off();
      clearTimeout(cap);
      void s.settled().then(resolve);
    };
    off = s.watch(check);
    check();
  });
  /** The server has received every frame the client wrote (or closed the socket, which drops the frame: then the hang guard ends the wait). */
  const afterSend = (): Promise<void> => serverHas(() => s.conns.reduce((n, c) => n + c.received.length, 0) >= sentN);
  const afterClose = (url: string): Promise<void> => {
    const u = new URL(url);
    return serverHas(() => s.conns.some((c) => c.url === u.pathname + u.search && c.closed));
  };
  return { afterSend, afterClose, fetch: (input, init) => fetch(map(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, LOCAL_HTTP_SCHEME), init), WebSocket: Local };
}

async function run(args: readonly string[], delivery: Delivery = 'text', closeCodeOverride?: number, relayOptions?: RelayOptions): Promise<{ code: number; out: string; err: string }> {
  srv = await startWsServer({ backend: 'relay', delivery, ...(relayOptions === undefined ? {} : { relayOptions }), ...(closeCodeOverride === undefined ? {} : { closeCodeOverride }) });
  let out = '';
  let err = '';
  const code = await runConformanceCli(args, { [CONF.urlEnv]: BASE }, { out: (l) => { out += `${l}\n`; }, err: (l) => { err += `${l}\n`; } }, localDeps(srv));
  return { code, out, err };
}

describe('relay:conformance runner', () => {
  it('passes the whole suite over real sockets (remote-only cases skip) and counts text delivery', async () => {
    const r = await run(FAST);
    const j = JSON.parse(r.out) as { report: { ok: boolean; failed: number; skipped: number; passed: number; results: { id: string; status: string; message?: string }[] }; delivery: { text: number; binary: number } };
    expect(r.err).toBe('');
    const fails = j.report.results.filter((x) => x.status === 'fail').map((x) => `${x.id}: ${x.message ?? ''}`);
    expect(fails, `failing cases: ${fails.join(', ')}`).toEqual([]);
    expect(j.report.failed).toBe(0);
    expect(j.report.passed).toBeGreaterThan(0);
    expect(j.report.skipped).toBeGreaterThan(0);
    expect(j.delivery.text).toBeGreaterThan(0);
    expect(j.delivery.binary).toBe(0);
    expect(r.code).toBe(CONF.exit.ok);
  });

  it('frames sent back to back from two sockets are handled in send order even when one sender lags', async () => {
    lagOn = true; // before the fix: hash.consumed (RESULT order) and queue.leave (QUEUE_LEAVE before the peer's QUEUE_JOIN) failed
    const r = await run(['--only', 'hash.consumed,queue.leave', ...FAST]);
    const j = JSON.parse(r.out) as { report: { passed: number; results: { id: string; status: string; message?: string }[] } };
    const fails = j.report.results.filter((x) => x.status === 'fail').map((x) => `${x.id}: ${x.message ?? ''}`);
    expect(fails, `failing cases: ${fails.join(', ')}`).toEqual([]);
    expect(j.report.passed).toBe(2);
  });

  it('a closed socket has left the queue before the next case joins, even when its close is slow', async () => {
    closeLagOn = true; // before the fix: queue.pairing and queue.disconnect-leaves were paired with the previous case's still queued player
    const r = await run(['--only', 'queue.', ...FAST]);
    const j = JSON.parse(r.out) as { report: { passed: number; results: { id: string; status: string; message?: string }[] } };
    const fails = j.report.results.filter((x) => x.status === 'fail').map((x) => `${x.id}: ${x.message ?? ''}`);
    expect(fails, `failing cases: ${fails.join(', ')}`).toEqual([]);
    expect(j.report.passed).toBe(5);
  });

  it('counts binary delivery and still passes when ASCII binary is accepted', async () => {
    const r = await run(['--only', 'hello', ...FAST], 'ascii-binary');
    const j = JSON.parse(r.out) as { delivery: { binary: number } };
    expect(j.delivery.binary).toBeGreaterThan(0);
    expect(r.code).toBe(CONF.exit.ok);
  });

  it('--strict-text turns binary delivery into case failures (exit 1)', async () => {
    const r = await run(['--only', 'hello', '--strict-text', ...FAST], 'ascii-binary');
    expect(r.code).toBe(CONF.exit.caseFailed);
  });

  it('a gateway that closes with 1000 fails the close-code cases, and --advisory-close checks the ERROR frame instead', async () => {
    const GATEWAY_CLOSE = 1000; // [contract] API Gateway closes with 1000
    const plain = JSON.parse((await run(['--only', 'malformed', ...FAST], 'text', GATEWAY_CLOSE)).out) as { report: { failed: number } };
    expect(plain.report.failed).toBeGreaterThan(0);
    await srv?.close();
    const adv = await run(['--only', 'malformed', '--advisory-close', ...FAST], 'text', GATEWAY_CLOSE);
    expect((JSON.parse(adv.out) as { report: { failed: number } }).report.failed).toBe(0);
    expect(adv.code).toBe(CONF.exit.ok);
  });

  it('--only chat: the chat cases pass over real sockets with chat on', async () => {
    const r = await run(['--only', 'chat', ...FAST], 'text', undefined, { chat: true });
    const j = JSON.parse(r.out) as { report: { passed: number; failed: number; results: { id: string; status: string }[] } };
    expect(j.report.failed).toBe(0);
    expect(j.report.passed).toBeGreaterThanOrEqual(6);
    expect(j.report.results.every((x) => x.id.startsWith('chat.'))).toBe(true);
    expect(r.code).toBe(CONF.exit.ok);
  });

  it('--only chat: every chat case skips (no failure) with chat off', async () => {
    const r = await run(['--only', 'chat', ...FAST]);
    const j = JSON.parse(r.out) as { report: { passed: number; failed: number; skipped: number } };
    expect([j.report.passed, j.report.failed]).toEqual([0, 0]);
    expect(j.report.skipped).toBeGreaterThanOrEqual(8);
    expect(r.code).toBe(CONF.exit.ok);
  });

  it('--no-binary skips malformed.binary instead of sending a binary message', async () => {
    const r = await run(['--only', 'malformed.binary', '--no-binary', ...FAST]);
    const j = JSON.parse(r.out) as { report: { skipped: number; failed: number } };
    expect([j.report.skipped, j.report.failed]).toEqual([1, 0]);
  });

  it('the resume reconnect reuses the first socket session token and mints no new session', async () => {
    srv = await startWsServer({ backend: 'relay', delivery: 'text' });
    const base = localDeps(srv);
    const sessionPosts: string[] = [];
    const ticketBearers: string[] = [];
    const spy: typeof fetch = (input, init) => {
      const path = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).pathname;
      if (path === '/session') sessionPosts.push(path);
      if (path === '/ticket') ticketBearers.push(new Headers(init?.headers).get('Authorization') ?? '');
      return (base.fetch ?? fetch)(input, init);
    };
    const code = await runConformanceCli(['--only', 'resume.within-grace', ...FAST], { [CONF.urlEnv]: BASE }, { out: () => undefined, err: () => undefined }, { ...base, fetch: spy });
    expect(code).toBe(CONF.exit.ok);
    // matched() opens two players (two sessions); the reconnect is a third socket on player A's token.
    expect(sessionPosts).toHaveLength(2);
    expect(ticketBearers).toHaveLength(3);
    expect(ticketBearers[2]).toBe(ticketBearers[0]);
  });

  it('exits 3 when no connection can be made', async () => {
    let out = '';
    const code = await runConformanceCli(
      ['--json', '--only', 'hello.welcome', '--timeout-ms', '200'],
      { [CONF.urlEnv]: BASE },
      { out: (l) => { out += l; }, err: () => undefined },
      { fetch: () => Promise.reject(new Error('down')) },
    );
    expect(code).toBe(CONF.exit.neverConnected);
    expect(out).toContain('"failed": 1');
  });

  it('exits 2 with a clear message for bad config', async () => {
    for (const [env, args] of [
      [{}, []],
      [{ [CONF.urlEnv]: `${BASE}/` }, []],
      [{ [CONF.urlEnv]: 'http://relay.example.invalid' }, []],
      [{ [CONF.urlEnv]: BASE }, ['--only', 'nope']],
      [{ [CONF.urlEnv]: BASE }, ['--timeout-ms', 'x']],
    ] as const) {
      let err = '';
      const code = await runConformanceCli(args, env, { out: () => undefined, err: (l) => { err += l; } });
      expect(code).toBe(CONF.exit.badConfig);
      expect(err).toContain('relay:conformance');
    }
  });
});
