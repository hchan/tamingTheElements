import http from 'node:http';
import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { startHoldFront, type HoldFront } from '../../tools/ci/e2e-hold-front';

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of closers.splice(0).reverse()) await close();
});

async function freePort(): Promise<number> {
  const s = net.createServer();
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => { r(); }));
  const p = (s.address() as net.AddressInfo).port;
  await new Promise<void>((r) => s.close(() => { r(); }));
  return p;
}

function startUpstream(port: number): Promise<void> {
  const srv = http.createServer((_q, res) => { res.end('ok'); });
  closers.push(() => new Promise<void>((r) => { srv.closeAllConnections(); srv.close(() => { r(); }); }));
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => { r(); }));
}

function get(port: number): Promise<string> {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, agent: false }, (res) => {
      let b = '';
      res.on('data', (d: Buffer) => { b += d.toString(); });
      res.on('end', () => { resolve(b); });
    }).on('error', reject);
  });
}

async function front(upstreamPort: number, holdMs: number): Promise<HoldFront> {
  const f = await startHoldFront({ listenPort: 0, upstreamPort, holdMs, retryMs: 20 });
  closers.push(async () => { await f.close(); });
  return f;
}

/** The front counts and releases a connection on socket events, which a loaded machine delivers late: poll, never a fixed sleep. */
const HELD_POLL = { timeout: 3000, interval: 10 };

describe('e2e hold front', () => {
  it('proxies when the upstream is up', async () => {
    const up = await freePort();
    await startUpstream(up);
    const f = await front(up, 2000);
    expect(await get(f.port)).toBe('ok');
  });

  it('holds a request while the upstream is down and serves it once it returns', async () => {
    const up = await freePort();
    const f = await front(up, 5000);
    const pending = get(f.port);
    await expect.poll(() => f.held(), HELD_POLL).toBe(1);
    await startUpstream(up);
    expect(await pending).toBe('ok');
    expect(f.held()).toBe(0);
  });

  it('drops the connection after holdMs when the upstream never returns', async () => {
    const up = await freePort();
    const f = await front(up, 150);
    await expect(get(f.port)).rejects.toThrow();
    expect(f.held()).toBe(0);
  });

  it('releases a held connection when the client gives up, and stops retrying the upstream', async () => {
    const up = await freePort();
    const f = await front(up, 5000);
    const sock = net.connect({ host: '127.0.0.1', port: f.port });
    sock.on('error', () => undefined);
    await new Promise<void>((r) => sock.once('connect', () => { r(); }));
    await expect.poll(() => f.held(), HELD_POLL).toBe(1);
    sock.destroy();
    await expect.poll(() => f.held(), HELD_POLL).toBe(0);
    // an upstream that appears later must not receive a connection from the abandoned client
    let hits = 0;
    const probe = net.createServer((c) => { hits++; c.destroy(); });
    closers.push(() => new Promise<void>((r) => { probe.close(() => { r(); }); }));
    await new Promise<void>((r) => probe.listen(up, '127.0.0.1', () => { r(); }));
    await new Promise((r) => setTimeout(r, 150));
    expect(hits).toBe(0);
  });
});

describe('startHoldFront upstream connect limit', () => {
  // A connect that neither succeeds nor fails: a socket that was never asked to connect.
  it('drops a stalled connect, says so once, and gives the client up at the hold limit', async () => {
    const told: string[] = [];
    let attempts = 0;
    const f = await startHoldFront({
      listenPort: 0,
      upstreamPort: 1,
      holdMs: 200,
      retryMs: 10,
      connectMs: 40,
      onStall: (m) => told.push(m),
      connect: () => {
        attempts++;
        return new net.Socket();
      },
    });
    closers.push(async () => { await f.close(); });
    const client = net.connect({ host: '127.0.0.1', port: f.port });
    await new Promise<void>((resolve, reject) => {
      const bound = setTimeout(() => { client.destroy(); reject(new Error('the client is still held after 5 s')); }, 5_000);
      client.on('error', () => undefined);
      client.on('close', () => { clearTimeout(bound); resolve(); });
    });
    expect(attempts).toBeGreaterThan(1);
    expect(told).toHaveLength(1);
    expect(told[0]).toContain('neither succeeded nor failed within 0.04 s');
  });
});
