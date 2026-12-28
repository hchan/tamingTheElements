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

  // ---- 1. Default keys: does a mouse-clicked button in a fight keep the attack keys? ----
  await page.goto(`${origin}/?seed=7#training`);
  await arenaUp();
  await ticksAtLeast(page, 150);
  const row = page.locator('[data-row=dummyMode]');
  const t0 = await row.innerText();
  await row.click();
  const t1 = await row.innerText();
  await page.keyboard.press('Space');
  await frames(page);
  const t2 = await row.innerText();
  await page.keyboard.press('Enter');
  await frames(page);
  obs('training-dummy-row', { before: t0, clicked: t1, afterSpace: t2, afterEnter: await row.innerText(), focus: await focused() });
  await shot('01-training-after-click-space');
  obs('pause-button-visible', await page.locator('#pauseButton').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('#pauseResume').click();
  await frames(page);
  obs('training-escape-resume-focus', await focused());
  await page.keyboard.press('Space');
  await frames(page);
  obs('training-paused-after-space', await paused());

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

  // ---- 3. Versus against the AI, without a reload: first moment, then mute. ----
  await clearGains();
  await page.evaluate(`window.location.hash = '#versus'`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await arenaUp();
  await step(30);
  obs('versus-first-look', await look());
  obs('versus-gains', await gains());
  obs('versus-aura', await aura());
  await step(250);
  await shot('05-versus-intro-over');
  await page.keyboard.press('Control+m');
  await step(5);
  await frames(page);
  obs('versus-gains-muted', await gains());
  obs('versus-muted', await look());

  // ---- 4. Local two-player, after a reload. ----
  await page.reload();
  await page.evaluate(`window.location.hash = '#main'`);
  await page.goto(`${origin}/?seed=7&manual=1&ff=arcade#arcade`);
  await page.reload();
  await clearGains();
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption('1');
  await page.getByLabel('Player 1 hero 1').selectOption('sindarosa');
  await page.getByLabel('Player 2 hero 1').selectOption('sindarosa');
  await page.locator('#arcadeLocalHelp > summary').click();
  obs('local-help', await page.locator('#arcadeLocalHelp').innerText());
  await shot('06-local-picker');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await arenaUp();
  await step(95);
  const [a] = await characters(page, 0);
  const [b] = await characters(page, 1);
  if (!a || !b) throw new Error('fighters');
  const at = async (id: number): Promise<{ x: number; y: number; hp: number }> => {
    const c = (await ev<{ id: number; x: number; y: number; hp: number }[]>(`window.__TTE__.arena.characters()`)).find((k) => k.id === id);
    if (!c) throw new Error('missing');
    return { x: c.x, y: c.y, hp: c.hp };
  };
  const line = (ax: number, bx: number): Promise<unknown> => ev(`(() => { const s = window.__TTE__.arena; s.place(${String(a.id)}, ${String(ax)}, 360, 0); s.place(${String(b.id)}, ${String(bx)}, 360, 4); })()`);
  await line(400, 900);
  for (const k of ['Numpad6', 'Numpad4', 'Numpad8', 'Numpad5', 'KeyD', 'KeyA', 'KeyW', 'KeyS', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'KeyL', 'KeyI']) {
    const before = [await at(a.id), await at(b.id)] as const;
    await page.keyboard.down(k);
    await step(10);
    await page.keyboard.up(k);
    const after = [await at(a.id), await at(b.id)] as const;
    await step(10);
    obs(`local-move ${k}`, { p1: [after[0].x - before[0].x, after[0].y - before[0].y], p2: [after[1].x - before[1].x, after[1].y - before[1].y] });
  }
  const slots = (): Promise<unknown> => ev(`window.__TTE__.arena.actionSlots().map((s) => [s.cmd, s.label, s.disabled])`);
  for (const k of ['Space', 'Digit1', 'Enter', 'Digit2', 'KeyP', 'Numpad0', 'KeyU']) {
    await step(300);
    await line(500, 700);
    const before = [await at(a.id), await at(b.id)] as const;
    await page.keyboard.down(k);
    await step(8);
    const mid = await slots();
    await step(52);
    await page.keyboard.up(k);
    await step(60);
    const after = [await at(a.id), await at(b.id)] as const;
    obs(`local-attack ${k}`, { p1lost: before[0].hp - after[0].hp, p2lost: before[1].hp - after[1].hp, slots: mid });
  }
  obs('local-gains', await gains());
  obs('local-look', await look());
  obs('local-aura', await aura());
  obs('local-hint', await ev<string>(`document.querySelector('#arcadeKeysHint')?.textContent ?? ''`));
  await shot('07-local-fight');

  // ---- 5. Training with the rebound keys. ----
  await page.goto(`${origin}/?seed=7#training`);
  await page.reload();
  await clearGains();
  await arenaUp();
  await ticksAtLeast(page, 150);
  const me = (await characters(page, 0))[0];
  if (!me) throw new Error('me');
  const holdTicks = async (p: Page, key: string, n: number): Promise<void> => {
    const start = await p.evaluate<number>(`window.__TTE__.arena.tick`);
    await p.keyboard.down(key);
    await ticksAtLeast(p, start + n);
    await p.keyboard.up(key);
    await ticksAtLeast(p, start + n + 5);
  };
  for (const k of ['Numpad6', 'KeyD', 'ArrowRight', 'Numpad4']) {
    const before = await at(me.id);
    await holdTicks(page, k, 25);
    obs(`training-move ${k}`, [(await at(me.id)).x - before.x]);
  }
  await page.keyboard.down('Numpad6');
  await page.keyboard.down('KeyP');
  await framesN(page, 3);
  obs('training-keys-held', await ev<string>(`document.querySelector('[data-empty]')?.textContent ?? ''`));
  await shot('08-training-keys-held');
  await page.keyboard.up('Numpad6');
  await page.keyboard.up('KeyP');
  obs('training-gains', await gains());
  obs('training-look', await look());
  obs('training-aura', await aura());
  obs('training-tick', await tick());

  // ---- 6. Replay viewer. ----
  await page.goto(`${origin}/?seed=7#replay`);
  await page.reload();
  await clearGains();
  await page.locator('#replayFile').setInputFiles(resolve('tests/fixtures/replays/arcade-1v1.replay.json'));
  await arenaUp();
  await ticksAtLeast(page, 150);
  obs('replay-gains', await gains());
  obs('replay-look', await look());
  obs('replay-aura', await aura());
  obs('replay-status', await page.locator('#replayStatus').innerText());
  await shot('09-replay');

  // ---- 7. Online between two local pages; this page keeps its keys and settings. ----
  const sender = new RouteSender();
  const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
  const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender);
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
  await page.locator('canvas').first().click({ position: { x: 300, y: 300 } });
  await online('after-canvas-click', 'Numpad6');
  await other.close();

  // ---- 8. Everything is still there after a last reload. ----
  await page.goto(`${origin}/?seed=7#keyBindings`);
  await page.reload();
  obs('reload-bindings', await ev<string[]>(`['up','down','left','right','slot1','slot2'].map((a) => document.querySelector('#bind-' + a + '-0').textContent + '/' + document.querySelector('#bind-' + a + '-1').textContent)`));
  obs('reload-look', await look());
  obs('errors', [...errors, ...qErrors]);
});
