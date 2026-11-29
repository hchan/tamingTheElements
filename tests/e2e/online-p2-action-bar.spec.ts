import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { type BrowserContext, expect, type Page, test, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type RelayEvent, type RelayOptions, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';

// ONLINE-RESULT-E2E (tests/e2e/online-quick.spec.ts is the setup-handshake sibling): two pages play a short online match to the end
// against the in-repo RelayCore (behind a Playwright interception of a placeholder host, nothing leaves the machine). The game
// sends HASH and RESULT (src/game/net/ws/match-report.ts), so the relay records the match as agreed and both pages show the same
// outcome; (Play again is a recorded known bug, below). A forced socket drop must resume the same match. The short match is `?matchticks=N`
// (dev and test builds only, src/game/app/online-arena.ts); `?ff=netbot` drives both sides.
//
// Run (the router picks the machine): corepack pnpm e2e -- tests/e2e/online-p2-action-bar.spec.ts

const ONLINE_URL = 'https://relay.example.invalid';
const OUT_DIR = 'node_modules/.tte-e2e-online-p2-bar';
const BUILD_ENV = { ...process.env, VITE_ONLINE_URL: ONLINE_URL };
const MATCH_TICKS = 300; // 6 s of sim at 50 Hz.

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
  preview = spawn('corepack', ['pnpm', 'exec', 'vite', 'preview', '--outDir', OUT_DIR, '--port', String(port), '--strictPort'], { stdio: 'inherit' });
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
  /** When true the relay sends each frame as a binary message holding the same ASCII text (docs/ONLINE-PROTOCOL.md); the client reads it as an ArrayBuffer. */
  binary = false;
  send(conn: string, text: string): void {
    this.routes.get(conn)?.send(this.binary ? Buffer.from(text, 'ascii') : text);
  }
  close(conn: string, code: number): void {
    void this.routes.get(conn)?.close({ code });
  }
}

interface Rig {
  readonly core: RelayCore;
  readonly sender: RouteSender;
  readonly ctx: RelayCtx;
  readonly events: RelayEvent[];
  /** Added to the relay's clock (ms): a test moves time past the disconnect grace without waiting for it. */
  skewMs: number;
}

async function serve(page: Page, name: string, rig: Rig): Promise<void> {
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
    rig.sender.routes.set(name, ws);
    ws.onMessage((m) => {
      if (typeof m === 'string') void rig.core.handle(name, m, rig.ctx);
    });
    ws.onClose(() => {
      if (rig.sender.routes.get(name) === ws) rig.sender.routes.delete(name);
      void rig.core.handleClose(name, rig.ctx);
    });
  });
}

/** Two pages, matched, picks done, arenas running (short match, bots on both sides). */
async function startMatch(browser: import('@playwright/test').Browser, opts: { binary?: boolean; relay?: Partial<RelayOptions>; ticks?: number } = {}): Promise<{ rig: Rig; a: Page; b: Page }> {
  const events: RelayEvent[] = [];
  const sender = new RouteSender();
  sender.binary = opts.binary === true;
  const clock = { skew: 0 };
  const ctx: RelayCtx = { now: () => Date.now() + clock.skew, randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { ...opts.relay, onEvent: (e) => { events.push(e); } });
  const rig: Rig = { core, sender, ctx, events, get skewMs() { return clock.skew; }, set skewMs(v: number) { clock.skew = v; } };
  const pages: Page[] = [];
  for (const name of ['a', 'b']) {
    const context = await browser.newContext();
    opened.push(context);
    const page = await context.newPage();
    await serve(page, name, rig);
    await page.goto(`${origin}/?matchticks=${String(opts.ticks ?? MATCH_TICKS)}&ff=netbot#online`);
    pages.push(page);
  }
  const [a, b] = pages as [Page, Page];
  for (const p of pages) await expect(p.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
  await a.locator('#quickFind').click();
  await expect(a.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.locator('#quickFind').click();
  await pickAndReady(pages);
  return { rig, a, b };
}

async function pickAndReady(pages: Page[]): Promise<void> {
  for (const p of pages) {
    await expect(p.locator('#quickStatus')).toContainText('Opponent found', { timeout: 20_000 });
    await expect(p.locator('#quickReady')).toBeVisible();
  }
  // Player 2 leads with a different hero than player 1 (default pick), so the two bars can differ.
  const sel = pages[1]?.locator('#quickRace1');
  await sel?.selectOption('rokcore');
  await pages[0]?.locator('#quickReady').click();
  await pages[1]?.locator('#quickReady').click();
  for (const p of pages) {
    await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 30_000 });
    await expect(p.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
    // Layout (user report: too much black margin): in a match the arena fills the viewport as in Play; the controls are folded into the round menu icon.
    const top = await p.evaluate<number>(`document.querySelector('#game')?.getBoundingClientRect().top ?? -1`);
    // On failure, name what sits above #game (tag, id, class, rect height, display) so a layout regression points at its cause instead of a bare number.
    const above = await p.evaluate<string>(`JSON.stringify([...(document.querySelector('#game')?.parentElement?.children ?? [])].filter((e) => e.id !== 'game').map((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return [e.tagName, e.id, String(e.className), Math.round(r.top), Math.round(r.height), c.display, c.position]; }))`);
    const why = `arena starts at the top of the screen (top ${String(top)}; siblings tag,id,class,top,height,display,position: ${above})`;
    expect(top, why).toBeGreaterThanOrEqual(0);
    expect(top, why).toBeLessThanOrEqual(2);
    await expect(p.locator('#quickLeave')).toBeHidden();
    await p.locator('#quickMenu').click();
    await expect(p.locator('#quickLeave')).toBeVisible();
    await expect(p.locator('#quickLink')).toBeVisible();
    await p.locator('#quickMenu').click();
    await expect(p.locator('#quickLeave')).toBeHidden();
    await expect(p.locator('#quickBack')).toBeHidden();
  }
}

interface BarRead { side: number; slots: string; heroes: string[] }

// Long gate (untagged): two pages plus a relay rig, about 40 s. online-p2-action-bar-side: the P2 page's action bar must show its own hero's abilities, not P1's.
test("online player 2 action bar shows the P2 hero's abilities, not P1's", async ({ browser }) => {
  test.setTimeout(240_000);
  const { a, b } = await startMatch(browser, { ticks: 3000 });
  const read = (p: Page): Promise<BarRead> =>
    p.evaluate<BarRead>(`(() => { const h = window.__TTE__; return { side: h.net()?.side ?? -1, slots: JSON.stringify(h.arena.actionSlots().map((s) => [s.cmd, s.kind, s.label, s.sprite, s.note])), heroes: h.arena.heroLabels() }; })()`);
  for (const p of [a, b]) await expect.poll(async () => (await read(p)).slots.length, { timeout: 30_000, message: 'the action bar shows its slots' }).toBeGreaterThan(10);
  const ra = await read(a);
  const rb = await read(b);
  console.log('P1', JSON.stringify(ra));
  console.log('P2', JSON.stringify(rb));
  expect(ra.side).toBe(0);
  expect(rb.side).toBe(1);
  await a.screenshot({ path: '.scratch/online-p1-bar.png' });
  await b.screenshot({ path: '.scratch/online-p2-bar.png' });
  expect(rb.slots).not.toBe(ra.slots);
});
