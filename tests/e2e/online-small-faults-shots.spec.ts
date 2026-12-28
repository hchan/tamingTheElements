import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { type WebSocket as ServerSocket, WebSocketServer } from 'ws';
import { RelayCore, type RelayCtx } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { collectErrors } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';

// TEMPORARY (online-small-faults-1227): pictures of what both players read after one reloads mid-fight, and a check that the
// ended screen's rank line and arena are inside a 960x540 window. Long gate (no tag). Removed after the run.

const ONLINE_URL = 'https://relay.example.invalid';
const SHOTS = process.env['SHOT_DIR'] ?? '.scratch/small-faults-shots';

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

let server: PreviewServer | undefined;
const opened: BrowserContext[] = [];

test.beforeAll(async () => {
  test.setTimeout(240_000);
  server = await startPreview('node_modules/.tte-e2e-online-small-faults', { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
});
test.afterAll(async () => {
  for (const c of opened.splice(0)) await c.close();
  server?.stop();
  wss?.close();
});
let wss: WebSocketServer | undefined;

test('a reload mid-fight and the ended screen at 960x540', async ({ browser }) => {
  test.setTimeout(420_000);
  mkdirSync(SHOTS, { recursive: true });
  // A real socket on loopback: Playwright's mocked one drops what a page sends while it unloads.
  const conns = new Map<string, { name: string; ws: ServerSocket }>();
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => Date.now()), {
    send: (id, text) => { const c = conns.get(id); if (c?.ws.readyState === 1) c.ws.send(text); },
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
    ws.on('message', (data: Buffer) => { void core.handle(id, data.toString('utf8'), ctx); });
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

  // The rank line and the arena must both be inside the window on the ended screen.
  const fits = async (p: Page, what: string): Promise<void> => {
    await expect(p.locator('#resultsRankTitle')).toBeVisible({ timeout: 10_000 });
    for (const sel of ['#quickStatus', '#resultsRankTitle', '#game canvas', '#quickAgain', '#quickBack']) {
      const box = await p.locator(sel).first().boundingBox();
      console.log(what, sel, JSON.stringify(box));
      expect.soft(box, `${what} ${sel}`).not.toBeNull();
      expect.soft((box?.y ?? 0) + (box?.height ?? 0), `${what} ${sel} bottom`).toBeLessThanOrEqual(540);
    }
  };

  // 1. The second player reloads the page mid-fight.
  await b.reload();
  await expect(status(a)).toHaveText('The match ended: a player left.', { timeout: 30_000 });
  await fits(a, 'left');
  await a.screenshot({ path: `${SHOTS}/1-ended-stayer-a.png` });
  await expect(status(b)).toHaveText('Your last match ended because you left the page.', { timeout: 30_000 });
  await b.screenshot({ path: `${SHOTS}/2-reloaded-b.png` });

  // 2. A second match played to its end: the longer result line, same window.
  await a.locator('#quickAgain').click();
  await expect(status(a)).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.locator('#quickFind').click();
  await ready();
  await expect(a.locator('#quickAgain')).toBeVisible({ timeout: 150_000 });
  await expect(a.locator('#resultsRankTitle')).toBeVisible({ timeout: 30_000 });
  console.log('played', await status(a).textContent());
  await fits(a, 'played');
  await a.screenshot({ path: `${SHOTS}/3-ended-played-a.png` });
  expect(errors.flat()).toEqual([]);
});
