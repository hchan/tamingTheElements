import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { type Browser, type BrowserContext, expect, type Page, test, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';

// CHAT-SCREENSHOT-VERIFY (ideas/done/chat-screenshot-verify.md): a real-game screenshot of the chat dock and the emote row during an
// online match. Same harness as tests/e2e/online-result.spec.ts: the in-repo RelayCore behind a Playwright interception of a
// placeholder host, nothing leaves the machine. Screenshots go to .scratch/chat-screenshot-verify/.
//
// Run (the router picks the machine): corepack pnpm e2e -- tests/e2e/chat-screenshot.spec.ts

const ONLINE_URL = 'https://relay.example.invalid';
const OUT_DIR = 'node_modules/.tte-e2e-chat-screenshot';
const SHOT_DIR = '.scratch/chat-screenshot-verify';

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
  const build = spawnSync('corepack', ['pnpm', 'exec', 'vite', 'build', '--mode', 'test', '--outDir', OUT_DIR, '--emptyOutDir'], {
    env: { ...process.env, VITE_ONLINE_URL: ONLINE_URL },
    stdio: 'inherit',
  });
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

class RouteSender implements Sender {
  readonly routes = new Map<string, WebSocketRoute>();
  send(conn: string, text: string): void {
    this.routes.get(conn)?.send(text);
  }
  close(conn: string, code: number): void {
    void this.routes.get(conn)?.close({ code });
  }
}

async function serve(page: Page, name: string, core: RelayCore, sender: RouteSender, ctx: RelayCtx): Promise<void> {
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
  };
  await page.route(`${ONLINE_URL}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname;
    const body = path === '/session' ? { session: `s-${name}`, expiresIn: 3600 } : path === '/ticket' ? { ticket: `t-${name}`, url: `wss://relay.example.invalid/ws?ticket=t-${name}` } : undefined;
    if (body === undefined) return route.fulfill({ status: 404, headers: cors });
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  });
  await page.routeWebSocket(/^wss:\/\/relay\.example\.invalid/, (ws) => {
    sender.routes.set(name, ws);
    ws.onMessage((m) => {
      if (typeof m === 'string') void core.handle(name, m, ctx);
    });
    ws.onClose(() => {
      if (sender.routes.get(name) === ws) sender.routes.delete(name);
      void core.handleClose(name, ctx);
    });
  });
}

async function startMatch(browser: Browser): Promise<{ a: Page; b: Page }> {
  const sender = new RouteSender();
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { chat: true });
  const pages: Page[] = [];
  for (const name of ['a', 'b']) {
    const context = await browser.newContext();
    opened.push(context);
    const page = await context.newPage();
    await serve(page, name, core, sender, ctx);
    await page.goto(`${origin}/?matchticks=1500&ff=netbot#online`);
    pages.push(page);
  }
  const [a, b] = pages as [Page, Page];
  for (const p of pages) await expect(p.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
  await a.locator('#quickFind').click();
  await expect(a.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.locator('#quickFind').click();
  for (const p of pages) {
    await expect(p.locator('#quickStatus')).toContainText('Opponent found', { timeout: 20_000 });
    await expect(p.locator('#quickReady')).toBeVisible();
  }
  await a.locator('#quickReady').click();
  await b.locator('#quickReady').click();
  for (const p of pages) {
    await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 30_000 });
    await expect(p.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  }
  return { a, b };
}

test('chat dock and emote row are visible in a live online match (screenshot)', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await startMatch(browser);
  mkdirSync(SHOT_DIR, { recursive: true });
  await expect(a.locator('#chatDock')).toBeVisible();
  await a.locator('#chatToggle').click();
  await expect(a.locator('#chatPanel')).toBeVisible();
  const emotes = a.locator('#chatDock .chat-emote');
  await expect(emotes.first()).toBeVisible();
  const n = await emotes.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await expect(emotes.nth(i)).toBeVisible();

  const label = (await emotes.first().textContent()) ?? '';
  await emotes.first().click();
  await expect(b.locator('.chat-line.chat-opponent').first()).toBeAttached({ timeout: 15_000 });
  await b.locator('#chatToggle').click();
  await expect(b.locator('#chatPanel')).toBeVisible();

  writeFileSync(`${SHOT_DIR}/emote-label.txt`, label);
  await a.screenshot({ path: `${SHOT_DIR}/match-a-dock-open.png` });
  await b.screenshot({ path: `${SHOT_DIR}/match-b-dock-open.png` });
  await a.locator('#chatDock').screenshot({ path: `${SHOT_DIR}/dock-a-closeup.png` });
});
