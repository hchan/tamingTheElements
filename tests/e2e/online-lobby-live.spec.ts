import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { type BrowserContext, expect, type Page, test, type WebSocketRoute } from '@playwright/test';
import { FakeLobbyRelay, type FakeLobbyConnection } from '../../src/game/net/ws/fake-lobby-relay';
import { decodeText, encodeText } from '../../src/game/net/ws/text-codec';

// LOBBY-10B (ideas/brainstorm/lobby-10b-live-screenshot-and-join-accept.md): the real build on the Online screen with the live open-games
// list against FakeLobbyRelay behind a Playwright WebSocket interception (placeholder host, nothing leaves the machine). Host on page a,
// list + Join on page b, MATCH_START arrives on the list socket and both pages reach the hero pick. Screenshots are attached to the test result.
// The same Join check against the real relay is `pnpm online:live-match --lobby` (needs TTE_RELAY_URL in the environment).
//
// Run: corepack pnpm e2e -- tests/e2e/online-lobby-live.spec.ts

const ONLINE_URL = 'https://relay.example.invalid';
const OUT_DIR = 'node_modules/.tte-e2e-online-lobby';
const BUILD_ENV = { ...process.env, VITE_ONLINE_URL: ONLINE_URL };

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

let preview: ChildProcess | undefined;
let origin = '';
const opened: BrowserContext[] = [];

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      const port = typeof addr === 'object' && addr !== null ? addr.port : 0;
      s.close(() => { resolve(port); });
    });
  });
}

async function waitUp(url: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`preview did not come up at ${url}`);
}

test.beforeAll(async () => {
  test.setTimeout(240_000);
  const build = spawnSync('corepack', ['pnpm', 'exec', 'vite', 'build', '--mode', 'test', '--outDir', OUT_DIR, '--emptyOutDir'], { env: BUILD_ENV, stdio: 'inherit' });
  if (build.status !== 0) throw new Error(`vite build failed (status ${String(build.status)})`);
  const port = await freePort();
  preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', OUT_DIR, '--port', String(port), '--strictPort'], { stdio: 'inherit' });
  origin = `http://localhost:${String(port)}`;
  await waitUp(origin);
});

test.afterAll(() => {
  preview?.kill('SIGTERM');
  preview = undefined;
});

test.afterEach(async () => {
  for (const c of opened.splice(0)) await c.close();
});

const WELCOME_CAPS_LOBBY = 2;

/** Guest session, ticket, and the relay socket: HELLO gets a WELCOME with the lobby cap, every other frame goes to the fake relay. */
async function serve(page: Page, name: string, relay: FakeLobbyRelay, flushers: Set<() => void>): Promise<void> {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
  await page.route(`${ONLINE_URL}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname;
    const body = path === '/session' ? { session: `s-${name}`, expiresIn: 3600 } : path === '/ticket' ? { ticket: `t-${name}`, url: `wss://relay.example.invalid/ws?ticket=t-${name}` } : undefined;
    if (body === undefined) return route.fulfill({ status: 404, headers: cors });
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  });
  await page.routeWebSocket(/^wss:\/\/relay\.example\.invalid/, (ws: WebSocketRoute) => {
    const conn: FakeLobbyConnection = relay.connect();
    let sentCount = 0;
    const flush = (): void => {
      while (sentCount < conn.sent.length) ws.send(encodeText(conn.sent[sentCount++] as Uint8Array));
    };
    flushers.add(flush);
    ws.onMessage((m) => {
      if (typeof m !== 'string') return;
      const b = decodeText(m);
      if (!b) return;
      if (b[0] === 0x01) {
        const w = new Uint8Array(9);
        w[0] = 0x02; w[1] = b[1] ?? 3; new DataView(w.buffer).setUint32(2, 77); w[7] = WELCOME_CAPS_LOBBY; w[8] = 64;
        ws.send(encodeText(w));
        return;
      }
      conn.send(b);
      for (const f of flushers) f(); // a join also answers the host's socket
    });
    ws.onClose(() => { flushers.delete(flush); conn.disconnect(); });
  });
}

test('host on one page, Join from the list on the other: MATCH_START on the list socket reaches the hero pick', async ({ browser }) => {
  test.setTimeout(180_000);
  const relay = new FakeLobbyRelay({ now: () => Date.now(), matchOnJoin: true });
  const flushers = new Set<() => void>();
  const pages: Page[] = [];
  for (const name of ['a', 'b']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    opened.push(context);
    const page = await context.newPage();
    await serve(page, name, relay, flushers);
    await page.goto(`${origin}/#online`);
    pages.push(page);
  }
  const [a, b] = pages as [Page, Page];

  // Nothing connects until the player asks for the list.
  for (const p of pages) await expect(p.locator('#lobbyShow')).toBeVisible({ timeout: 30_000 });
  expect(relay.roomCount).toBe(0);

  await a.locator('#lobbyShow').click();
  await expect(a.locator('#lobbyHost')).toBeVisible({ timeout: 20_000 });
  await a.locator('#lobbyHost').click();
  await expect(a.locator('#lobbyMine')).toContainText('Your game is open', { timeout: 20_000 });

  await b.locator('#lobbyShow').click();
  const join = b.locator('.onlineLobbyJoin').first();
  await expect(join).toBeVisible({ timeout: 20_000 });
  await b.locator('#lobby').scrollIntoViewIfNeeded();
  await test.info().attach('online-open-games.png', { body: await b.screenshot(), contentType: 'image/png' });

  await join.click();
  for (const p of pages) {
    await expect(p.locator('#quickPick')).toBeVisible({ timeout: 20_000 });
    await expect(p.locator('#quickReady')).toBeVisible();
    await expect(p.locator('#lobbyList')).toHaveCount(0);
  }
  await test.info().attach('online-pick-after-join.png', { body: await b.screenshot(), contentType: 'image/png' });
});
