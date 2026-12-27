import { mkdirSync, writeFileSync } from 'node:fs';
import { type Page, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { expect, test } from './support/test';
import { characters, START } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY (screens-at-common-sizes-1227): pictures of the menus and result screens at common desktop sizes. Removed after use.
// Long gate: visual only. SHOT_ONLY=<regex> limits the pictures taken.

const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
const SIZES = (process.env['SHOT_SIZES'] ?? '1280x720,1366x768,1920x1080').split(',').map((s) => {
  const [w, h] = s.split('x').map(Number);
  return { width: w ?? 0, height: h ?? 0 };
});

const METRICS = `(() => {
  const se = document.scrollingElement;
  const shown = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const tag = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : '') + ' "' + (e.textContent ?? '').trim().slice(0, 40) + '"';
  const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const off = [...document.querySelectorAll('button, a[href], select, input')].filter((e) => { if (!shown(e)) return false; const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5 || r.left < -0.5 || r.top < -0.5; }).map((e) => [tag(e), box(e)]);
  const clipped = [...document.querySelectorAll('body *')].filter((e) => { if (!shown(e) || !(e.textContent ?? '').trim() || e.closest('svg')) return false; const s = getComputedStyle(e); if (e.clientWidth <= 1) return false; const x = e.scrollWidth > e.clientWidth + 1; const y = e.scrollHeight > e.clientHeight + 1 && s.overflowY !== 'visible'; return x || y; }).map((e) => [tag(e), e.scrollWidth, e.clientWidth, e.scrollHeight, e.clientHeight, getComputedStyle(e).overflow]);
  let small = [];
  for (const e of document.querySelectorAll('body *')) { if (!shown(e) || e.closest('svg')) continue; if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 14) small.push([tag(e), f]); }
  return JSON.stringify({ scroll: [se.scrollWidth, se.scrollHeight], inner: [innerWidth, innerHeight], off: off.slice(0, 30), clipped: clipped.slice(0, 30), small: small.slice(0, 20) }, null, 1);
})()`;

/** Decodes the pictures on screen and lets finite animations end. */
const SETTLE = `(async () => {
  const urls = new Set();
  for (const e of document.querySelectorAll('body, body *')) for (const m of getComputedStyle(e).backgroundImage.matchAll(/url\\("([^"]+)"\\)/g)) urls.add(m[1]);
  const imgs = [...urls].map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => undefined); });
  const own = [...document.images].map((i) => i.decode().catch(() => undefined));
  const anims = document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => undefined));
  await Promise.race([Promise.all([...imgs, ...own, ...anims, document.fonts.ready]), new Promise((r) => setTimeout(r, 8000))]);
  return true;
})()`;

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const size = page.viewportSize();
  const tag = `${process.env['SHOT_TAG'] ?? 'before'}-${name}-${String(size?.height ?? 0)}`;
  await page.evaluate(SETTLE);
  await frames(page);
  await page.screenshot({ path: `${DIR}/${tag}.png` });
  const metrics = await page.evaluate<string>(METRICS);
  writeFileSync(`${DIR}/${tag}.json`, metrics);
  const m = JSON.parse(metrics) as { scroll: number[]; inner: number[] };
  if ((m.scroll[1] ?? 0) > (m.inner[1] ?? 0)) await page.screenshot({ path: `${DIR}/${tag}-full.png`, fullPage: true });
}

const INTRO = 91;
const KO_TO_ROUND_END = 30 + 120 + 60;
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

async function pick(page: Page, size: number, local: boolean, hash = '#arcade', flags = 'arcade'): Promise<void> {
  await page.goto(`${START}&ff=${flags}${hash}`);
  await expect(page.locator('#arcadePick')).toBeVisible();
  if (local) await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption(String(size));
}

async function ko(page: Page, team: number, count: number): Promise<void> {
  for (let k = 0; k < count; k++) {
    const [c] = await characters(page, team);
    if (!c) return;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setHp(${String(c.id)}, 0); a.step(1); })()`);
  }
}

/** Fights rounds until the result page: `who` is the team knocked out each round (-1: both). */
async function fightOut(page: Page, who: number, size: number): Promise<void> {
  await waitForArena(page);
  for (let round = 0; round < 5; round++) {
    await step(page, INTRO);
    if (who >= 0) await ko(page, who, size);
    else {
      const [a] = await characters(page, 0);
      const [b] = await characters(page, 1);
      await page.evaluate(`(() => { const x = window.__TTE__.arena; x.setHp(${String(a?.id)}, 0); x.setHp(${String(b?.id)}, 0); x.step(1); })()`);
    }
    await step(page, KO_TO_ROUND_END);
    if (who >= 0 ? round === 1 : round === 2) break;
  }
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 30_000 });
  await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
}

async function result(page: Page, name: string, who: number, size: number, local = false): Promise<void> {
  await pick(page, size, local);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await fightOut(page, who, size);
  await shot(page, name);
}

const chooseTour = async (page: Page, flags = 'arcade'): Promise<void> => {
  await page.goto(`${START}&ff=${flags}#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
};

async function stageCard(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Start tour' }).click();
  await expect(page.getByRole('heading', { name: 'Stage 1 of 9' })).toBeVisible();
  await expect(page.locator('#tourStage .tsRoster .tsFace').first()).toBeVisible();
  await waitFor(page, 'tour stage stylesheets loaded', `['tourSelectCss', 'tourStageFitCss'].every((id) => !!document.getElementById(id)?.sheet)`);
  await shot(page, name);
}

for (const size of SIZES) {
  const h = String(size.height);
  test.describe(`common sizes ${h}`, () => {
    test.use({ viewport: size });

    test(`menus ${h}`, async ({ page }) => {
      test.setTimeout(300_000);
      await page.goto(`${START}&ff=arcade#main`);
      await expect(page.locator('#menu a').first()).toBeVisible();
      await shot(page, 'main');
      await page.goto(`${START}&ff=arcade#tour`);
      await expect(page.getByRole('button', { name: 'Start tour' })).toBeVisible();
      await shot(page, 'tour-pick');
      await chooseTour(page);
      await shot(page, 'tour-pick-chosen');
      await stageCard(page, 'tour-stage');
      await page.evaluate(`localStorage.setItem('tte.tour.v1', JSON.stringify({ v: 1, seed: 7, hero: ['fiara', 'rokcore', 'curomo'], stage: 6, continues: 2, status: 'playing' }))`);
      await page.goto(`${START}&ff=arcade#main`);
      await page.goto(`${START}&ff=arcade#tour`);
      await expect(page.locator('#tourResume')).toBeVisible();
      await shot(page, 'tour-resume');
      await page.locator('#tourResumeRun').click();
      await expect(page.locator('#tourStage')).toBeVisible();
      await shot(page, 'tour-stage7');
      await page.goto(`${START}&ff=arcade#settings`);
      await expect(page.getByLabel('Reduce motion')).toBeVisible();
      await shot(page, 'settings');
      await page.goto(`${START}&ff=arcade#help`);
      await expect(page.locator('nav.helpJump')).toBeVisible();
      await shot(page, 'help');
      for (const name of ['Controls']) {
        await page.locator('nav.helpJump').getByRole('button', { name, exact: true }).click();
        await shot(page, `help-${name.toLowerCase()}`);
      }
    });

    test(`versus picks ${h}`, async ({ page }) => {
      test.setTimeout(300_000);
      for (const local of [false, true]) {
        for (const n of [1, 2, 3]) {
          await page.goto(`${START}&ff=arcade#main`);
          await pick(page, n, local);
          await shot(page, `pick-${String(n)}v${String(n)}-${local ? 'two' : 'ai'}`);
        }
      }
    });

    test(`splashes and pause ${h}`, async ({ page }) => {
      test.setTimeout(300_000);
      await chooseTour(page, 'arcade,holdSplash');
      await page.getByRole('button', { name: 'Start tour' }).click();
      await page.getByRole('button', { name: 'Fight' }).click();
      await expect(page.locator('#tourSplash .vsBench li')).toHaveCount(4);
      await shot(page, 'tour-splash');
      await page.evaluate(`localStorage.clear()`);

      for (const n of [1, 3]) {
        await page.goto(`${START}&ff=arcade#main`);
        await pick(page, n, false);
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route(/arcade-setup|phaser-config/, async (route) => {
          await held;
          await route.continue();
        });
        await page.reload();
        await expect(page.locator('#arcadePick')).toBeVisible();
        await page.getByLabel('Team').selectOption(String(n));
        await page.getByRole('button', { name: 'Fight!' }).click();
        await expect(page.locator('#battle > h1.heading')).toHaveAttribute('data-montage-step', 'intro');
        await page.evaluate(`Promise.all([...document.querySelectorAll('.montageFighter img')].map((i) => i.decode()))`);
        await shot(page, `vs-splash-${String(n)}v${String(n)}`);
        release();
        await page.unrouteAll({ behavior: 'wait' });
        await waitForArena(page);
      }

      await page.goto(`/?seed=7&ff=arcade#main`);
      await page.goto(`/?seed=7&ff=arcade#arcade`);
      await page.getByRole('button', { name: /^Fight/ }).click();
      await waitForArena(page);
      await page.keyboard.press('Escape');
      await waitFor(page, 'game paused', `window.__TTE__.state().paused === true`);
      await expect(page.getByRole('dialog')).toBeVisible();
      await shot(page, 'pause');
    });

    test(`results 1v1 ${h}`, async ({ page }) => {
      test.setTimeout(400_000);
      await result(page, 'result-win', 1, 1);
      await page.goto(`${START}&ff=arcade#main`);
      await result(page, 'result-loss', 0, 1);
      await page.goto(`${START}&ff=arcade#main`);
      await result(page, 'result-draw', -1, 1);
    });

    test(`results 3v3 and two players ${h}`, async ({ page }) => {
      test.setTimeout(400_000);
      await result(page, 'result-3v3-win', 1, 3);
      await page.goto(`${START}&ff=arcade#main`);
      await result(page, 'result-3v3-loss', 0, 3);
      await page.goto(`${START}&ff=arcade#main`);
      await result(page, 'result-two-p2', 0, 1, true);
    });
  });
}

test.describe('access pictures 768', () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test('high contrast and reduced motion: result and stage card', async ({ page }) => {
    test.setTimeout(400_000);
    await page.goto(`${START}&ff=arcade#settings`);
    await page.getByLabel('High contrast').check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await waitFor(page, 'main menu mounted', `window.__TTE__.state().mountedRoute === '#main'`);
    await result(page, 'contrast-result-loss', 0, 1);
    await chooseTour(page);
    await stageCard(page, 'contrast-tour-stage');
    await page.evaluate(`localStorage.clear()`);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${START}&ff=arcade#main`);
    await result(page, 'reduced-result-win', 1, 1);
    await chooseTour(page);
    await stageCard(page, 'reduced-tour-stage');
  });
});

// ---- Online start page: a build with a placeholder service address, the real RelayCore behind interception. ----
const ONLINE_URL = 'https://relay.example.invalid';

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
      sender.routes.delete(name);
      void core.handleClose(name, ctx);
    });
  });
}

test.describe('online start page', () => {
  let server: PreviewServer | undefined;
  test.beforeAll(async () => {
    test.setTimeout(240_000);
    server = await startPreview('node_modules/.tte-e2e-common-sizes', { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
  });
  test.afterAll(() => {
    server?.stop();
  });

  test('online start page pictures', async ({ browser }) => {
    test.setTimeout(300_000);
    for (const size of SIZES) {
      const sender = new RouteSender();
      const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
      const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender);
      const context = await browser.newContext({ baseURL: server?.origin ?? '', viewport: size });
      const a = await context.newPage();
      const b = await context.newPage();
      await serve(a, 'a', core, sender, ctx);
      await serve(b, 'b', core, sender, ctx);
      await a.goto('/?seed=7#online');
      await expect(a.getByRole('button', { name: /Find an opponent/ })).toBeVisible();
      await shot(a, 'online-start');
      await b.goto('/?seed=8#online');
      await b.locator('#lobbyShow').click();
      await b.locator('#lobbyHost').click();
      await expect(b.locator('#lobbyMine')).toContainText('Your game is open', { timeout: 20_000 });
      await shot(b, 'online-hosting');
      await a.locator('#lobbyShow').click();
      await expect(a.locator('.onlineLobbyJoin').first()).toBeVisible({ timeout: 20_000 });
      await shot(a, 'online-list');
      await context.close();
    }
  });
});
