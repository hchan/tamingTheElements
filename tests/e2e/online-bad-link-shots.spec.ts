import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { type WebSocket as ServerSocket, WebSocketServer } from 'ws';
import { RelayCore, type RelayCtx } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { collectErrors } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';

// TEMPORARY (online-bad-connection-1227): pictures of what each player sees when the link freezes, the other page is reloaded
// mid-fight and the other player presses Leave. Removed after the run.

const ONLINE_URL = 'https://relay.example.invalid';
const SHOTS = process.env['SHOT_DIR'] ?? '.scratch/bad-link-shots';

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

let server: PreviewServer | undefined;
const opened: BrowserContext[] = [];

test.beforeAll(async () => {
  test.setTimeout(240_000);
  server = await startPreview('node_modules/.tte-e2e-online-bad-link', { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
});
test.afterAll(async () => {
  for (const c of opened.splice(0)) await c.close();
  server?.stop();
  wss?.close();
});
let wss: WebSocketServer | undefined;

test('freeze, reload and Leave during an online fight', async ({ browser }) => {
  test.setTimeout(420_000);
  mkdirSync(SHOTS, { recursive: true });
  const held = new Map<string, (() => void)[]>();
  // A real socket on loopback: Playwright's mocked one drops what a page sends while it unloads.
  const conns = new Map<string, { name: string; ws: ServerSocket }>();
  const pass = (name: string, fn: () => void): void => { const q = held.get(name); if (q) q.push(fn); else fn(); };
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => Date.now()), {
    send: (id, text) => { const c = conns.get(id); if (c) pass(c.name, () => { if (c.ws.readyState === 1) c.ws.send(text); }); },
    close: (id, code) => { conns.get(id)?.ws.close(code); },
  }, {});
  const sockets = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  wss = sockets;
  await new Promise<void>((resolve) => { sockets.once('listening', () => { resolve(); }); });
  const port = (sockets.address() as AddressInfo).port;
  const errors: string[][] = [];
  let next = 0;
  sockets.on('connection', (ws, req) => {
    const name = req.url?.includes('ticket=t-b') === true ? 'b' : 'a';
    const id = `${name}${String(next++)}`;
    conns.set(id, { name, ws });
    ws.on('message', (data: Buffer) => { pass(name, () => { void core.handle(id, data.toString('utf8'), ctx); }); });
    ws.on('close', () => { conns.delete(id); void core.handleClose(id, ctx); });
  });
  const open = async (name: string): Promise<Page> => {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
    opened.push(context);
    const page = await context.newPage();
    errors.push(collectErrors(page));
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
    await page.route(`${ONLINE_URL}/**`, async (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const path = new URL(req.url()).pathname;
      const body = path === '/session' ? { session: `s-${name}`, expiresIn: 3600 } : path === '/ticket' ? { ticket: `t-${name}`, url: `wss://relay.example.invalid/ws?ticket=t-${name}` } : undefined;
      if (body === undefined) return route.fulfill({ status: 404, headers: cors });
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    });
    await page.addInitScript(`{
      const Real = window.WebSocket;
      window.WebSocket = class extends Real {
        constructor(url, protocols) { super(String(url).replace('wss://relay.example.invalid', 'ws://127.0.0.1:${String(port)}'), protocols); }
      };
    }`);
    await page.goto(`${server?.origin ?? ''}/?matchticks=4000&stallticks=1500&ff=netbot#online`);
    await expect(page.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
    return page;
  };
  const [a, b] = await Promise.all([open('a'), open('b')]);
  const status = (p: Page) => p.locator('#quickStatus');
  const tick = (p: Page): Promise<number> => p.evaluate<number>(`window.__TTE__.state().tick`);
  const ready = async (): Promise<void> => {
    for (const p of [a, b]) await expect(status(p)).toContainText('Opponent found', { timeout: 20_000 });
    for (const p of [a, b]) await p.locator('#quickReady').click();
    for (const p of [a, b]) await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 30_000 });
    for (const p of [a, b]) await expect.poll(() => tick(p), { timeout: 60_000 }).toBeGreaterThan(40);
  };
  await a.locator('#quickFind').click();
  await expect(status(a)).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.locator('#quickFind').click();
  await ready();

  // 1. Nothing arrives at or leaves the second player for a while.
  held.set('b', []);
  await expect(status(a)).toHaveText('Waiting for the connection...', { timeout: 30_000 });
  await a.screenshot({ path: `${SHOTS}/1-freeze-a.png` });
  const queued = held.get('b') ?? [];
  held.delete('b');
  for (const fn of queued) fn();
  await expect(status(a)).toBeHidden({ timeout: 30_000 });
  const resumed = await tick(a);
  await expect.poll(() => tick(a), { timeout: 30_000 }).toBeGreaterThan(resumed + 40);
  await a.screenshot({ path: `${SHOTS}/2-after-freeze-a.png` });

  // 2. The first player presses Leave.
  await a.locator('#quickMenu').click();
  await a.locator('#quickLeave').click();
  await expect(status(b)).toHaveText('The match ended: a player left.', { timeout: 30_000 });
  await b.screenshot({ path: `${SHOTS}/5-leave-stayer-b.png` });
  await expect(b.locator('#quickAgain')).toBeVisible();
  await expect(b.locator('#quickBack')).toBeVisible();

  // 3. A second match, and the second player reloads the page mid-fight.
  await a.evaluate(`window.location.hash = 'online'`);
  await a.locator('#quickFind').click();
  await expect(status(a)).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.reload();
  await b.locator('#quickFind').click();
  await ready();
  await b.reload();
  await expect(status(a)).toHaveText('The match ended: a player left.', { timeout: 30_000 });
  await a.screenshot({ path: `${SHOTS}/3-reload-stayer-a.png` });
  await expect(b.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
  await b.screenshot({ path: `${SHOTS}/4-reload-reloader-b.png` });
  expect(errors.flat()).toEqual([]);
});
