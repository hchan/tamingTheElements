import { resolve } from 'node:path';
import { type Page, type WebSocketRoute } from '@playwright/test';
import { expect, test } from './support/test';
import { RelayCore, type RelayCtx, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { collectErrors, characters } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';
import { frames, framesN, waitFor, ARENA_READY } from './support/wait';

// TEMPORARY probe for ideas own-settings-every-mode-1227; removed in a later commit.
const ONLINE_URL = 'https://relay.example.invalid';
let server: PreviewServer | undefined;
let origin = '';

test.use({ viewport: { width: 1280, height: 720 } });

test.beforeAll(async () => {
  test.setTimeout(240_000);
  server = await startPreview('node_modules/.tte-e2e-own-settings', { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
  origin = server.origin;
});
test.afterAll(() => {
  server?.stop();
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
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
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
      sender.routes.delete(name);
      void core.handleClose(name, ctx);
    });
  });
}

const GAINS_HOOK = `(() => { const g = []; window.__gains = g; const o = BaseAudioContext.prototype.createGain;
  BaseAudioContext.prototype.createGain = function () { const n = o.call(this); g.push(n); return n; }; })()`;

test('probe: own settings in every mode', async ({ page, browser }, info) => {
  test.setTimeout(900_000);
  const errors = collectErrors(page);
  await page.addInitScript(GAINS_HOOK);
  const obs = (name: string, value: unknown): void => {
    console.log(`OBS ${name} ${JSON.stringify(value)}`);
  };
  const shot = async (name: string): Promise<void> => {
    await frames(page);
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
  };
  const ev = <T>(s: string): Promise<T> => page.evaluate<T>(s);
  const step = (n: number): Promise<unknown> => ev(`window.__TTE__.arena.stepLive(${String(n)})`);
  const tick = (): Promise<number> => ev<number>(`window.__TTE__.arena.tick`);
  const arenaUp = async (): Promise<void> => {
    await waitFor(page, 'arena', ARENA_READY, { timeout: 60_000 });
  };
  const ticksAtLeast = async (p: Page, n: number): Promise<void> => {
    await waitFor(p, `tick ${String(n)}`, `!!window.__TTE__?.arena && window.__TTE__.arena.tick >= ${String(n)}`, { timeout: 90_000 });
  };
  const gains = (): Promise<number[]> => ev<number[]>(`window.__gains.map((n) => Math.round(n.gain.value * 100) / 100).slice(0, 14)`);
  const clearGains = (): Promise<unknown> => ev(`window.__gains.length = 0`);
  const look = (): Promise<unknown> =>
    ev(`({ rm: document.documentElement.dataset.reduceMotion, hc: document.documentElement.dataset.highContrast, muted: localStorage.getItem('Taming the Elements.muted'), vol: localStorage.getItem('tte.volumes') })`);
  const aura = (): Promise<unknown> => ev(`window.__TTE__.arena.idleAura().then((a) => a && ({ reduced: a.reduced, highContrast: a.highContrast }))`);
  const focused = (): Promise<string> => ev<string>(`(() => { const a = document.activeElement; return a ? a.tagName + '#' + a.id + '.' + a.className + ' ' + (a.dataset.row ?? '') : ''; })()`);
  const paused = (): Promise<boolean> => ev<boolean>(`!!document.querySelector('#pauseOverlay:not([hidden])')`);

  // ---- 2. Rebind through the screen, change the settings. ----
  await page.goto(`${origin}/?seed=7&manual=1&ff=arcade#keyBindings`);
  const bind = async (action: string, slot: number, code: string): Promise<void> => {
    await page.locator(`#bind-${action}-${String(slot)}`).click();
    await page.keyboard.press(code);
  };
  for (const [action, code] of [['up', 'Numpad8'], ['down', 'Numpad5'], ['left', 'Numpad4'], ['right', 'Numpad6'], ['slot1', 'KeyP'], ['slot2', 'Numpad0']] as const) {
    await bind(action, 0, code);
    await bind(action, 1, 'Backspace');
  }
  await shot('04-key-bindings');
  await page.evaluate(`window.location.hash = '#settings'`);
  await page.locator('#volume-music').fill('20');
  await page.locator('#volume-sfx').fill('30');
  await page.locator('#setting-reduceMotion').check();
  await page.locator('#setting-highContrast').check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await frames(page);
  obs('after-settings', await look());

  const holdTicks = async (p: Page, key: string, n: number): Promise<void> => {
    const start = await p.evaluate<number>(`window.__TTE__.arena.tick`);
    await p.keyboard.down(key);
    await ticksAtLeast(p, start + n);
    await p.keyboard.up(key);
    await ticksAtLeast(p, start + n + 5);
  };

  // ---- 7. Online between two local pages; this page keeps its keys and settings. ----
  const sender = new RouteSender();
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { chat: true });
  const other = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const q = await other.newPage();
  const qErrors = collectErrors(q);
  await serve(page, 'a', core, sender, ctx);
  await serve(q, 'b', core, sender, ctx);
  await page.goto(`${origin}/#online`);
  await page.reload();
  await clearGains();
  await q.goto(`${origin}/#online`);
  await page.locator('#quickFind').click();
  await expect(page.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 30_000 });
  await q.locator('#quickFind').click();
  await expect(page.locator('#quickReady')).toBeVisible({ timeout: 30_000 });
  await page.locator('#quickReady').click();
  await expect(page.locator('#quickStatus')).toContainText('Waiting for your opponent', { timeout: 20_000 });
  await q.locator('#quickReady').click();
  await arenaUp();
  await ticksAtLeast(page, 200);
  const pos = async (): Promise<number[]> => [...(await characters(page, 0)).slice(0, 1), ...(await characters(page, 1)).slice(0, 1)].map((c) => (c as unknown as { x: number }).x);
  const online = async (name: string, key: string): Promise<void> => {
    const before = await pos();
    await holdTicks(page, key, 25);
    await framesN(page, 20);
    const after = await pos();
    obs(`online-move ${name}`, after.map((x, i) => x - (before[i] ?? 0)));
  };
  for (const k of ['Numpad6', 'KeyD', 'ArrowRight', 'Numpad4']) await online(k, k);
  obs('online-gains', await gains());
  obs('online-look', await look());
  obs('online-aura', await aura());
  await shot('10-online-fight');
  await page.keyboard.press('KeyT');
  await frames(page);
  obs('online-chat-after-T', { open: await ev<boolean>(`document.querySelector('#chatPanel')?.hidden === false`), focus: await focused() });
  if (await page.locator('#chatPanel').isHidden()) await page.locator('#chatToggle').click();
  const mine = (): Promise<number> => page.locator('.chat-line.chat-you').count();
  const after = async (name: string, key: string): Promise<void> => {
    obs(`online-focus ${name}`, { focus: await focused(), lines: await mine(), note: await page.locator('#chatNote').innerText() });
    await online(name, key);
    await page.keyboard.press('Space');
    await framesN(page, 10);
    obs(`online-space ${name}`, { focus: await focused(), lines: await mine(), note: await page.locator('#chatNote').innerText() });
    await shot(`11-online-${name}`);
    await page.evaluate(`document.activeElement?.blur()`);
  };
  await page.locator('#chatEmotes button').first().click();
  await after('after-emote-click', 'Numpad6');
  await page.locator('#chatEmotes button').nth(1).click();
  await page.locator('#chatEmotes button').nth(2).click();
  await after('after-fast-second-emote', 'Numpad4');
  await page.locator('#chatReport').click();
  await after('after-report-click', 'Numpad6');
  await page.getByText('Hide rude words').click();
  await after('after-filter-label-click', 'Numpad4');
  await page.locator('.chat-filter input').click();
  await after('after-filter-box-click', 'Numpad6');
  const menu = page.locator('#quickMenu');
  const open = (): Promise<string | null> => menu.getAttribute('aria-expanded');
  await menu.click();
  await menu.click();
  obs('menu-after-two-clicks', { open: await open(), focus: await focused() });
  await page.keyboard.press('Space');
  await framesN(page, 10);
  obs('menu-after-space', await open());
  await shot('12-online-menu');
  if ((await open()) === 'true') await menu.click();
  await page.evaluate(`document.activeElement?.blur()`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await framesN(page, 10);
  obs('menu-after-two-escapes', { open: await open(), focus: await focused() });
  await page.keyboard.press('Space');
  await framesN(page, 10);
  obs('menu-escape-then-space', await open());
  await other.close();

  // ---- 8. Everything is still there after a last reload. ----
  await page.goto(`${origin}/?seed=7#keyBindings`);
  await page.reload();
  obs('reload-bindings', await ev<string[]>(`['up','down','left','right','slot1','slot2'].map((a) => document.querySelector('#bind-' + a + '-0').textContent + '/' + document.querySelector('#bind-' + a + '-1').textContent)`));
  obs('reload-look', await look());
  obs('errors', [...errors, ...qErrors]);
});
