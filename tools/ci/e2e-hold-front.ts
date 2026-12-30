// A tiny TCP front for the e2e preview port: it holds incoming connections while the
// upstream (vite preview) is down or restarting, so a test inside a restart window waits
// instead of failing with ERR_CONNECTION_REFUSED. Pure Node, no Playwright.
// Wired into e2e-server.ts by default (opt out with TTE_E2E_HOLD_FRONT=0; holdFrontOn); see ideas/done/e2e-connection-holding-front.md.
import net from 'node:net';

interface HoldFrontOptions {
  /** Port the front listens on (what Playwright's baseURL points at). */
  listenPort: number;
  /** Port the real preview serves on. */
  upstreamPort: number;
  host?: string;
  /** How long a held connection waits for the upstream before it is dropped. */
  holdMs?: number;
  /** Delay between upstream connect retries. */
  retryMs?: number;
  /** One upstream connect that neither succeeds nor fails is dropped after this long (the kernel's own limit is 75 s on macOS). */
  connectMs?: number;
  /** Told once, the first time a connect is dropped that way. */
  onStall?: (msg: string) => void;
  /** Tests only: how an upstream connect is made. */
  connect?: (target: { host: string; port: number }) => net.Socket;
}

export interface HoldFront {
  /** Resolved listen port (useful when listenPort is 0). */
  port: number;
  /** Connections currently waiting for the upstream. */
  held(): number;
  /** Points new (and retrying) connections at another upstream port, e.g. after the preview lost its port. */
  setUpstream(port: number): void;
  close(): Promise<void>;
}

export const DEFAULT_HOLD_MS = 30_000;
export const DEFAULT_RETRY_MS = 200;
const DEFAULT_CONNECT_MS = 5_000;

export async function startHoldFront(opts: HoldFrontOptions): Promise<HoldFront> {
  const host = opts.host ?? '127.0.0.1';
  const holdMs = opts.holdMs ?? DEFAULT_HOLD_MS;
  const retryMs = opts.retryMs ?? DEFAULT_RETRY_MS;
  const connectMs = opts.connectMs ?? DEFAULT_CONNECT_MS;
  const connect = opts.connect ?? ((target: { host: string; port: number }): net.Socket => net.connect(target));
  let stallTold = false;
  const sockets = new Set<net.Socket>();
  let held = 0;
  let upstreamPort = opts.upstreamPort;

  const server = net.createServer((client) => {
    sockets.add(client);
    client.on('close', () => sockets.delete(client));
    client.on('error', () => client.destroy());
    client.pause(); // buffer client bytes until the upstream is connected
    const deadline = performance.now() + holdMs;
    let counted = false;
    let timer: NodeJS.Timeout | undefined;
    const release = (): void => {
      if (counted) held--;
      counted = false;
    };
    client.on('close', () => {
      if (timer) clearTimeout(timer);
      release();
    });

    const attempt = (): void => {
      if (client.destroyed) return;
      const up = connect({ host, port: upstreamPort });
      sockets.add(up);
      const stall = setTimeout(() => {
        if (!stallTold) opts.onStall?.(`hold front: a connect to upstream port ${String(upstreamPort)} neither succeeded nor failed within ${String(connectMs / 1000)} s; dropped`);
        stallTold = true;
        up.destroy(new Error('connect limit'));
      }, connectMs);
      up.on('close', () => {
        clearTimeout(stall);
        sockets.delete(up);
      });
      up.once('connect', () => {
        clearTimeout(stall);
        release();
        up.on('error', () => client.destroy());
        client.on('close', () => up.destroy());
        client.pipe(up);
        up.pipe(client);
        client.resume();
      });
      up.once('error', () => {
        up.destroy();
        if (client.destroyed) return;
        if (performance.now() >= deadline) {
          client.destroy();
          return;
        }
        if (!counted) {
          counted = true;
          held++;
        }
        timer = setTimeout(attempt, retryMs);
      });
    };
    attempt();
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.listenPort, host, () => resolve());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : opts.listenPort;

  return {
    port,
    held: () => held,
    setUpstream: (p) => {
      upstreamPort = p;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const s of sockets) s.destroy();
      }),
  };
}
