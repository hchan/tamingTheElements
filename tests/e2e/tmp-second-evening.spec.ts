import { appendFileSync, mkdirSync } from 'node:fs';
import { type Browser, type BrowserContext, expect, type Page, test, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type RelayEvent, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { collectErrors } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY picture spec (second-evening-rehearsal-1227), removed before the branch is finished. Long gate.
const ONLINE_URL = 'https://relay.example.invalid';
const SHOTS = '.scratch/shots';
const SIZE = { width: 1280, height: 720 };

test.use({ viewport: SIZE, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

let server: PreviewServer | undefined;
let origin = '';
const opened: BrowserContext[] = [];
const pageErrors: string[][] = [];
const timers: ReturnType<typeof setInterval>[] = [];

test.beforeAll(async () => {
  test.setTimeout(240_000);
  mkdirSync(SHOTS, { recursive: true });
  server = await startPreview('node_modules/.tte-e2e-second-evening', { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
  origin = server.origin;
});
test.afterAll(() => {
  server?.stop();
});
test.afterEach(async () => {
  for (const t of timers.splice(0)) clearInterval(t);
  const errors = pageErrors.splice(0).flat();
  for (const c of opened.splice(0)) await c.close();
  if (errors.length > 0) note(`PAGE ERRORS in "${test.info().title}": ${JSON.stringify(errors)}`);
});

function note(line: string): void {
  console.log(line);
  appendFileSync(`${SHOTS}/notes.txt`, `${line}\n`);
}

const DESCRIBE = `(() => {
  const vis = (e) => !!e && !e.closest('[hidden]') && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const text = (id) => { const e = document.getElementById(id); return vis(e) ? e.textContent : undefined; };
  const f = document.activeElement;
  const controls = [...document.querySelectorAll('button, a.menuLink, a.menuButton')].filter(vis);
  const off = controls.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1 || r.left < -1; });
  return JSON.stringify({ hash: location.hash, status: text('quickStatus'), fail: text('quickFailure'), link: text('quickLink'),
    focus: f ? (f.id || f.tagName) + ':' + (f.textContent || '').trim().slice(0, 30) : null,
    controls: controls.map((b) => (b.textContent || '').trim().slice(0, 28)).slice(0, 14),
    offscreen: off.map((b) => (b.textContent || '').trim().slice(0, 28)).slice(0, 8) });
})()`;

async function shot(p: Page, name: string): Promise<void> {
  await p.bringToFront();
  await frames(p);
  await p.screenshot({ path: `${SHOTS}/${name}.png` });
  note(`${name} ${await p.evaluate<string>(DESCRIBE)}`);
}

class RouteSender implements Sender {
  readonly routes = new Map<string, WebSocketRoute>();
  send(conn: string, text: string): void {
    this.routes.get(conn)?.send(text);
  }
  close(conn: string, code: number): void {
    void this.routes.get(conn)?.close({ code });
  }
}

interface Rig {
  core: RelayCore;
  sender: RouteSender;
  ctx: RelayCtx;
  events: RelayEvent[];
  sockets: number;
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
    const conn = `${name}${String(++rig.sockets)}`;
    rig.sender.routes.set(conn, ws);
    ws.onMessage((m) => {
      if (typeof m === 'string') void rig.core.handle(conn, m, rig.ctx);
    });
    ws.onClose(() => {
      rig.sender.routes.delete(conn);
      void rig.core.handleClose(conn, rig.ctx);
    });
  });
}

async function boot(browser: Browser, query: string): Promise<{ rig: Rig; a: Page; b: Page }> {
  const events: RelayEvent[] = [];
  const sender = new RouteSender();
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { lobby: true, rematch: true, onEvent: (e) => { events.push(e); } });
  const rig: Rig = { core, sender, ctx, events, sockets: 0 };
  timers.push(setInterval(() => void core.sweep(ctx), 3000)); // the hosted service sweeps on a timer too
  const [a, b] = (await Promise.all(
    ['a', 'b'].map(async (name) => {
      const context = await browser.newContext({ viewport: SIZE });
      opened.push(context);
      const page = await context.newPage();
      pageErrors.push(collectErrors(page));
      await serve(page, name, rig);
      await page.goto(`${origin}/${query}#online`);
      await expect(page.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
      return page;
    }),
  )) as [Page, Page];
  return { rig, a, b };
}

const status = (p: Page) => p.locator('#quickStatus');

async function find(a: Page, b: Page): Promise<void> {
  await a.locator('#quickFind').click();
  await expect(status(a)).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.locator('#quickFind').click();
}

async function ready(pages: Page[]): Promise<void> {
  for (const p of pages) await expect(p.locator('#quickReady')).toBeVisible({ timeout: 30_000 });
  await Promise.all(pages.map((p) => p.locator('#quickReady').click()));
  for (const p of pages) await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 45_000 });
}

const ended = async (pages: Page[]): Promise<void> => {
  for (const p of pages) await expect(p.locator('#quickAgain')).toBeVisible({ timeout: 120_000 });
};

const tickPast = (p: Page, n: number): Promise<void> => waitFor(p, `tick ${String(n)}`, `window.__TTE__.state().tick >= ${String(n)}`, { timeout: 60_000 });

test('A host, join, fight, result, play again by both', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '?matchticks=150&stallticks=1500&ff=netbot');
  await shot(a, 'a01-idle');
  await a.locator('#lobbyShow').click();
  await shot(a, 'a02-open-games-empty');
  await a.locator('#lobbyHost').click();
  await expect(a.locator('#lobbyMine')).toContainText('open', { timeout: 20_000 });
  await shot(a, 'a03-hosting');
  await b.locator('#lobbyShow').click();
  await expect(b.locator('.onlineLobbyJoin').first()).toBeVisible({ timeout: 20_000 });
  await shot(b, 'a04-join-list');
  await b.locator('.onlineLobbyJoin').first().click();
  for (const p of [a, b]) await expect(p.locator('#quickReady')).toBeVisible({ timeout: 30_000 });
  await shot(a, 'a05-host-pick');
  await shot(b, 'a06-joiner-pick');
  await a.locator('#quickReady').click();
  await shot(a, 'a07-host-waiting');
  await b.locator('#quickReady').click();
  for (const p of [a, b]) await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 45_000 });
  await tickPast(a, 30);
  await shot(a, 'a08-fight');
  await a.locator('#quickMenu').click();
  await shot(a, 'a09-fight-menu-open');
  await a.keyboard.press('Escape');
  await shot(a, 'a10-fight-menu-closed');
  await ended([a, b]);
  await shot(a, 'a11-result-host');
  await shot(b, 'a12-result-joiner');
  await a.locator('#quickAgain').click();
  await shot(a, 'a13-asked-again');
  await shot(b, 'a14-peer-asked');
  await b.locator('#quickAgain').click();
  for (const p of [a, b]) await expect(p.locator('#quickReady')).toBeVisible({ timeout: 40_000 });
  await shot(a, 'a15-second-pick');
  await ready([a, b]);
  await tickPast(a, 30);
  await shot(b, 'a16-second-fight');
  await ended([a, b]);
  await shot(a, 'a17-second-result');
});

test('B play again asked by one side only', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '?matchticks=80&stallticks=1500&ff=netbot');
  await find(a, b);
  await ready([a, b]);
  await ended([a, b]);
  await a.locator('#quickAgain').click();
  await shot(a, 'b01-one-asked');
  await expect(status(a)).not.toContainText('Waiting for your opponent', { timeout: 40_000 });
  await shot(a, 'b02-asker-after-timeout');
  await shot(b, 'b03-other-after-timeout');
  if (await b.locator('#quickAgain').isVisible()) {
    await b.locator('#quickAgain').click();
    await shot(b, 'b04-other-asks-late');
    await shot(a, 'b05-asker-when-other-late');
  }
});

test('C one side goes Back on the result screen', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '?matchticks=80&stallticks=1500&ff=netbot');
  await find(a, b);
  await ready([a, b]);
  await ended([a, b]);
  await b.locator('#quickBack').click();
  await expect(b).toHaveURL(/#main$/);
  await shot(a, 'c01-peer-left-result');
  await a.locator('#quickAgain').click();
  await shot(a, 'c02-again-after-peer-left');
});

test('D asker waits and the other goes Back', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '?matchticks=80&stallticks=1500&ff=netbot');
  await find(a, b);
  await ready([a, b]);
  await ended([a, b]);
  await a.locator('#quickAgain').click();
  await expect(status(a)).toContainText('Waiting', { timeout: 10_000 });
  await b.locator('#quickBack').click();
  await expect(status(a)).not.toContainText('Waiting for your opponent', { timeout: 40_000 });
  await shot(a, 'd01-asker-after-peer-back');
});

test('E one side leaves mid-fight through the match menu', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '?matchticks=6000&stallticks=250&ff=netbot');
  await find(a, b);
  await ready([a, b]);
  await tickPast(b, 40);
  await a.locator('#quickMenu').click();
  await a.locator('#quickLeave').click();
  await shot(a, 'e01-leaver');
  await shot(b, 'e02-stayer-at-once');
  await expect(status(b)).toBeVisible({ timeout: 30_000 });
  await shot(b, 'e03-stayer-first-message');
  await expect(b.locator('#quickBack')).toBeVisible({ timeout: 90_000 });
  await shot(b, 'e04-stayer-ended');
  if (await b.locator('#quickAgain').isVisible()) {
    await b.locator('#quickAgain').click();
    await shot(b, 'e05-stayer-play-again');
  }
});

test('F Escape in a live online fight', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '?matchticks=6000&stallticks=250&ff=netbot');
  await find(a, b);
  await ready([a, b]);
  await tickPast(a, 40);
  await a.bringToFront();
  await a.keyboard.press('Escape');
  await shot(a, 'f01-after-escape');
  await shot(b, 'f02-other-after-escape');
});

test('G opponent never gets ready: Find a new opponent', async ({ browser }) => {
  test.setTimeout(400_000);
  const { a, b } = await boot(browser, '');
  await find(a, b);
  for (const p of [a, b]) await expect(p.locator('#quickReady')).toBeVisible({ timeout: 30_000 });
  await a.locator('#quickReady').click();
  await shot(a, 'g01-waiting-pick');
  await expect(a.locator('#quickNewOpponent')).toBeVisible({ timeout: 90_000 });
  await shot(a, 'g02-offer-new');
  await shot(b, 'g03-silent-side');
  await a.locator('#quickNewOpponent').click();
  await shot(a, 'g04-after-new');
  await shot(b, 'g05-silent-side-after');
});

async function pause(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await waitFor(page, 'game paused', `window.__TTE__.state().paused === true`);
}

async function giveUp(page: Page, prefix: string): Promise<void> {
  await pause(page);
  await shot(page, `${prefix}-pause`);
  await page.locator('#pauseGiveUp').click();
  await shot(page, `${prefix}-giveup-confirm`);
  await page.locator('#pauseGiveUp').click();
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 30_000 });
  await shot(page, `${prefix}-result`);
}

const PICKS = `JSON.stringify(Object.fromEntries([...document.querySelectorAll('#arcadePick select')].map((s) => [s.name, s.value])))`;
const HEROES = `JSON.stringify(window.__TTE__.arena.characters().map((c) => [c.team, c.maxHp]))`;

test('H Versus: give up, change fighters, rematch', async ({ page }) => {
  test.setTimeout(400_000);
  pageErrors.push(collectErrors(page));
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('radio', { name: /2v2/ }).click();
  await page.locator('.heroTile', { hasText: 'Treenoc' }).click();
  await page.locator('.heroTile', { hasText: 'Fiara' }).click();
  await shot(page, 'h01-pick');
  note(`h picks before ${await page.evaluate<string>(PICKS)}`);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await tickPast(page, 100);
  await shot(page, 'h02-fight');
  await giveUp(page, 'h03');
  await page.locator('#arcadeChange').click();
  await shot(page, 'h04-change-fighters');
  note(`h picks after change ${await page.evaluate<string>(PICKS)}`);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  note(`h heroes second ${await page.evaluate<string>(HEROES)}`);
  await tickPast(page, 100);
  await giveUp(page, 'h05');
  await page.locator('#arcadeRematch').click();
  await waitForArena(page);
  await tickPast(page, 100);
  note(`h heroes rematch ${await page.evaluate<string>(HEROES)}`);
  await shot(page, 'h06-rematch-fight');
});

test('I a ready Super in a Versus fight', async ({ page }) => {
  test.setTimeout(400_000);
  pageErrors.push(collectErrors(page));
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await tickPast(page, 100);
  await shot(page, 'i01-fight-empty-bar');
  await page.evaluate(`window.__TTE__.arena.setMeter(0, 1000)`);
  const t = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await tickPast(page, t + 10);
  await shot(page, 'i02-super-ready');
  await page.screenshot({ path: `${SHOTS}/i02-super-ready-top.png`, clip: { x: 0, y: 0, width: 1280, height: 180 } });
  await page.screenshot({ path: `${SHOTS}/i02-super-ready-bottom.png`, clip: { x: 0, y: 540, width: 1280, height: 180 } });
  await page.keyboard.down('Digit5');
  const u = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await tickPast(page, u + 3);
  await page.keyboard.up('Digit5');
  await tickPast(page, u + 10);
  await shot(page, 'i03-super-cast');
  note(`i superFx ${await page.evaluate<string>(`JSON.stringify(window.__TTE__.arena.superFx() ?? null)`)}`);
  await tickPast(page, u + 140);
  await shot(page, 'i04-after-super');
  await page.screenshot({ path: `${SHOTS}/i04-after-super-bottom.png`, clip: { x: 0, y: 540, width: 1280, height: 180 } });
  await page.keyboard.press('Digit5');
  const v = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await tickPast(page, v + 10);
  await shot(page, 'i05-press-when-empty');
});
