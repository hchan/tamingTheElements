import { mkdirSync } from 'node:fs';
import { type Browser, type BrowserContext, expect, type Locator, type Page, test, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { START, collectErrors } from './parity/helpers';
import { pickDaySubset, utcDay } from './support/day-subset';
import { waitForArena } from './support/wait';
import { type PreviewServer, startPreview } from './support/preview-server';

// min-text-shots (ideas/done/min-text-shots.md): real-game screenshots and computed-style checks for the 14 px text floor on
// the main-menu sub-labels, the Online screen big-button sub-labels, the first-run hint in short landscape, and the chat unread badge.
// Cases b and d need an online build (placeholder relay host, in-repo RelayCore behind a Playwright interception, as chat-screenshot.spec.ts).
// Run: corepack pnpm e2e -- tests/e2e/min-text-shots.spec.ts --pc-fetch .scratch/min-text-shots

const ONLINE_URL = 'https://relay.example.invalid';
const OUT_DIR = 'node_modules/.tte-e2e-min-text-shots';
// Screenshots are written only when SHOT_DIR is set (nothing asserts them); the Run line above shows the usual value.
const SHOT_DIR = process.env.SHOT_DIR;
const MIN_PX = 14;
// Cases b (Online) and d (chat badge) boot their own online contexts and tests/repo pins their CSS floors (not the fits checks): one runs per UTC day,
// both with TTE_E2E_MIN_TEXT_FULL=1 or a SHOT_DIR run (e2e-min-text-shots-boot-share-1224). TTE_E2E_MIN_TEXT_DAY pins the day.
const FULL = process.env['TTE_E2E_MIN_TEXT_FULL'] === '1' || (SHOT_DIR ?? '') !== '';
const day = process.env['TTE_E2E_MIN_TEXT_DAY'] === undefined ? utcDay(Date.now()) : Number(process.env['TTE_E2E_MIN_TEXT_DAY']);
const ROTATED = pickDaySubset(['b', 'd'], { day, slots: 2, full: FULL });

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

let server: PreviewServer | undefined;
let origin = '';
const opened: BrowserContext[] = [];


test.beforeAll(async () => {
  test.setTimeout(240_000);
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  server = await startPreview(OUT_DIR, { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
  origin = server.origin;
});

test.afterAll(() => {
  server?.stop();
  server = undefined;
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

function makeRelay(): { core: RelayCore; sender: RouteSender; ctx: RelayCtx } {
  const sender = new RouteSender();
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { chat: true });
  return { core, sender, ctx };
}

async function player(browser: Browser, name: string, relay: ReturnType<typeof makeRelay>, query: string, viewport = { width: 1280, height: 720 }): Promise<Page> {
  const context = await browser.newContext({ viewport });
  opened.push(context);
  const page = await context.newPage();
  await serve(page, name, relay.core, relay.sender, relay.ctx);
  await page.goto(`${origin}/${query}#online`);
  await expect(page.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
  return page;
}

/** Screenshot to SHOT_DIR/name, only when SHOT_DIR is set. */
async function shot(target: Page | Locator, name: string): Promise<void> {
  if (SHOT_DIR) await target.screenshot({ path: `${SHOT_DIR}/${name}` });
}

interface SubLabel {
  id: string;
  fontSize: number;
  content: string;
  fits: boolean;
}

/** Page-side: every visible button matching `selector` that carries data-sub, with its ::after font size and whether its content fits its box. */
const subLabels = (page: Page, selector: string): Promise<SubLabel[]> =>
  page.evaluate<SubLabel[]>(`(() => {
    return Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
      .filter((b) => b.getAttribute('data-sub') && b.getClientRects().length > 0)
      .map((b) => {
        const cs = getComputedStyle(b, '::after');
        return {
          id: b.id || b.textContent || '?',
          fontSize: parseFloat(cs.fontSize),
          content: cs.content,
          fits: b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1,
        };
      });
  })()`);

function expectSubLabelsOk(labels: SubLabel[], min: number): void {
  expect(labels.length, 'sub-labelled buttons found').toBeGreaterThanOrEqual(min);
  for (const l of labels) {
    expect(l.content, `${l.id} sub-label is drawn`).not.toBe('none');
    expect(l.fontSize, `${l.id} sub-label font size`).toBeGreaterThanOrEqual(MIN_PX);
    expect(l.fits, `${l.id} sub-label stays inside its button`).toBe(true);
  }
}

/** Smallest desktop case: 960x540 with the Smallest display-size scale (1, as applyUiScale sets it). Old 0.72em of ~15.8px is ~11px there. */
const SMALL = { width: 960, height: 540 };
async function setSmallest(page: Page): Promise<void> {
  await page.setViewportSize(SMALL);
  await page.evaluate(`document.documentElement.style.setProperty('--ui-scale', '1')`);
  await page.evaluate(`window.__TTE__.settled()`);
}

test('a) main menu sub-labels are at least 14px and inside their buttons at 1280x720 and 960x540 (Smallest)', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}#main`);
  await page.locator('#menu .mainMenuList li button').first().waitFor();
  await page.evaluate(`window.__TTE__.settled()`);
  expectSubLabelsOk(await subLabels(page, '#menu .mainMenuList li button'), 3);
  await shot(page, 'a-main-menu-1280x720.png');
  await setSmallest(page);
  expectSubLabelsOk(await subLabels(page, '#menu .mainMenuList li button'), 3);
  await shot(page, 'a-main-menu-960x540-smallest.png');
  expect(errors).toEqual([]);
});

if (ROTATED.includes('b'))
  test('b) Online screen big-button sub-labels are at least 14px and inside their buttons at 1280x720 and 960x540 (Smallest)', async ({ browser }) => {
  const page = await player(browser, 'a', makeRelay(), '?seed=7');
  await page.evaluate(`window.__TTE__.settled()`);
  expectSubLabelsOk(await subLabels(page, '#menu .onlineScreen button.onlineBig'), 1);
  await shot(page, 'b-online-screen-1280x720.png');
  await setSmallest(page);
  expectSubLabelsOk(await subLabels(page, '#menu .onlineScreen button.onlineBig'), 1);
  await shot(page, 'b-online-screen-960x540-smallest.png');
});

test('c) first-run hint at 900x500 is at least 14px and overlaps no visible control', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 900, height: 500 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(160)');
  const card = page.locator('#firstRunHint');
  await expect(card).toBeVisible({ timeout: 15_000 });
  // The card fades by itself after about 2.5 s and a screenshot is slower than that, so measure at once, then swap in a still copy to shoot.
  const r = await page.evaluate<{ fontSize: number; hits: string[] }>(`(() => {
    const hint = document.getElementById('firstRunHint');
    const h = hint.getBoundingClientRect();
    const hits = [];
    for (const c of document.querySelectorAll('button, [role=button], input, select, a[href]')) {
      if (hint.contains(c)) continue;
      const cs = getComputedStyle(c);
      const b = c.getBoundingClientRect();
      if (b.width === 0 || b.height === 0 || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      if (b.left < h.right && b.right > h.left && b.top < h.bottom && b.bottom > h.top) hits.push((c.id || c.className || c.tagName) + '');
    }
    const fontSize = parseFloat(getComputedStyle(hint).fontSize);
    const still = hint.cloneNode(true);
    still.classList.remove('firstRunFade');
    hint.after(still);
    hint.remove();
    return { fontSize, hits };
  })()`);
  await page.evaluate(`window.__TTE__.settled()`);
  await shot(page, 'c-first-run-hint-900x500.png');
  expect(r.fontSize, 'first-run hint font size').toBeGreaterThanOrEqual(MIN_PX);
  expect(r.hits, 'controls the hint overlaps').toEqual([]);
  expect(errors).toEqual([]);
});

if (ROTATED.includes('d'))
  test('d) chat dock closed with an unread message: the badge is at least 14px and its text fits', async ({ browser }) => {
  test.setTimeout(300_000);
  const relay = makeRelay();
  const [a, b] = await Promise.all([player(browser, 'a', relay, '?matchticks=1500&ff=netbot', SMALL), player(browser, 'b', relay, '?matchticks=1500&ff=netbot', SMALL)]);
  await a.locator('#quickFind').click();
  await expect(a.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 20_000 });
  await b.locator('#quickFind').click();
  for (const p of [a, b]) {
    await expect(p.locator('#quickStatus')).toContainText('Opponent found', { timeout: 20_000 });
    await expect(p.locator('#quickReady')).toBeVisible();
  }
  await a.locator('#quickReady').click();
  await b.locator('#quickReady').click();
  for (const p of [a, b]) {
    await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 30_000 });
    await expect(p.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  }
  // A sends two emotes at once: B's dock stays closed and collects unread; A's note line is filled by the Report button below (nothing to report).
  await a.locator('#chatToggle').click();
  const emote = a.locator('#chatDock .chat-emote').first();
  await expect(emote).toBeVisible();
  await emote.click();
  await emote.click();
  await expect(b.locator('#chatUnread')).not.toBeEmpty({ timeout: 15_000 });
  await expect(b.locator('#chatPanel')).toBeHidden();
  await b.evaluate(`window.__TTE__.settled()`);
  const badge = await b.evaluate<{ fontSize: number; fits: boolean; text: string }>(`(() => {
    const e = document.getElementById('chatUnread');
    return { fontSize: parseFloat(getComputedStyle(e).fontSize), fits: e.scrollWidth <= e.clientWidth, text: e.textContent };
  })()`);
  await shot(b, 'd-chat-unread-closed.png');
  await shot(b.locator('#chatDock'), 'd-chat-unread-closed-dock.png');
  expect(badge.fontSize, 'unread badge font size').toBeGreaterThanOrEqual(MIN_PX);
  expect(badge.fits, `unread badge "${badge.text}" fits its box`).toBe(true);

  // Count and note lines on A (panel open).
  await a.locator('#chatReport').click();
  await expect(a.locator('#chatNote')).not.toBeEmpty();
  const lines = await a.evaluate<{ count: { fontSize: number; fits: boolean }; note: { fontSize: number; fits: boolean; text: string } }>(`(() => {
    const m = (id) => { const e = document.getElementById(id); return { fontSize: parseFloat(getComputedStyle(e).fontSize), fits: e.scrollWidth <= e.clientWidth, text: e.textContent }; };
    return { count: m('chatCount'), note: m('chatNote') };
  })()`);
  expect(lines.count.fontSize, 'chat count font size').toBeGreaterThanOrEqual(MIN_PX);
  expect(lines.count.fits, 'chat count fits').toBe(true);
  expect(lines.note.fontSize, 'chat note font size').toBeGreaterThanOrEqual(MIN_PX);
  expect(lines.note.fits, `chat note "${lines.note.text}" fits`).toBe(true);
  await shot(a.locator('#chatDock'), 'd-chat-count-note-open-dock.png');
});
