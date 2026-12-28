import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { goToHash } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';
import { frames, waitFor, waitForArena } from './support/wait';

// TEMPORARY (settings-apply-in-every-fight-1227): removed after one PC run.
const shotDir = process.env['SHOT_DIR'];
const ONLINE_URL = 'https://relay.example.invalid';
const PRIMARY = 16;
const SECONDARY = 32;
const CHARGE = 1 << 15;

test.use({ viewport: { width: 1280, height: 720 }, launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });
test.setTimeout(420_000);

const shot = async (page: Page, name: string): Promise<void> => {
  if (shotDir) await page.screenshot({ path: `${shotDir}/settings-${name}.png` });
};

async function setSettings(page: Page, base: string, quiet: boolean, turbo = false): Promise<void> {
  await page.goto(`${base}/`);
  await goToHash(page, '#settings');
  await page.getByLabel('Show damage numbers').setChecked(!quiet);
  if (turbo) await page.getByLabel('Turbo').check();
  await page.getByLabel('Reduce motion').setChecked(quiet);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await waitFor(page, 'main menu route is mounted', `window.__TTE__.state().mountedRoute === '#main'`);
}

interface Seen { frames: number; numberFrames: number; maxBoxes: number; shook: boolean; tick: number; ms: number }

/** Samples every drawn frame of a running fight until 8 of them held a damage number in the HUD model, or 150 s. */
const watch = (page: Page): Promise<Seen> =>
  page.evaluate<Seen>(`new Promise((resolve) => {
    const out = { frames: 0, numberFrames: 0, maxBoxes: 0, shook: false, tick: 0, ms: 0 };
    const t0 = performance.now();
    const f = () => {
      const a = window.__TTE__.arena;
      if (a) {
        const fx = a.fx();
        if (fx.numbers.length) out.numberFrames++;
        out.maxBoxes = Math.max(out.maxBoxes, fx.numberBoxes.length);
        const h = a.hitFx();
        if (a.shaking() || h.shakeX !== 0 || h.shakeY !== 0) out.shook = true;
      }
      out.frames++; out.ms = Math.round(performance.now() - t0); out.tick = a ? a.tick : -1;
      if (out.ms < 150000 && out.numberFrames < 8) requestAnimationFrame(f); else resolve(out);
    };
    requestAnimationFrame(f);
  })`);

for (const quiet of [false, true]) {
  const mode = quiet ? 'quiet' : 'default';

  test(`replay, ${mode} settings`, async ({ page }) => {
    await setSettings(page, '', quiet);
    await page.goto('/#replay');
    expect(JSON.parse(readFileSync('tests/fixtures/replays/arcade-1v1.replay.json', 'utf8'))).toBeTruthy();
    await page.locator('#replayFile').setInputFiles('tests/fixtures/replays/arcade-1v1.replay.json');
    await waitForArena(page);
    await page.locator('#replay2x').click();
    const seen = await watch(page);
    console.log(`PARITY replay ${mode} ${JSON.stringify(seen)}`);
    await shot(page, `replay-${mode}`);
    expect(seen.numberFrames).toBeGreaterThan(0);
    expect(await page.evaluate('document.documentElement.dataset.reduceMotion')).toBe(String(quiet));
    if (quiet) expect(seen).toMatchObject({ maxBoxes: 0, shook: false });
    else expect(seen.maxBoxes).toBeGreaterThan(0);
  });

  test(`training, ${mode} settings`, async ({ page }) => {
    await setSettings(page, '', quiet);
    await page.goto('/?seed=7#training');
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(220)`);
    const place = `(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 700, 380, 0); a.place(foe.id, 780, 380, 4); })()`;
    await page.evaluate(place);
    const cycle = [CHARGE, CHARGE, PRIMARY | SECONDARY, PRIMARY, SECONDARY];
    let live = 0;
    let boxes = 0;
    let shook = false;
    for (let t = 0; t < 300 && live < 10; t++) {
      await page.evaluate(`window.__TTE__.arena.step(1, [${String(cycle[t % cycle.length])}, 0])`);
      await frames(page);
      const r = await page.evaluate<{ n: number; b: number; s: boolean }>(`(() => { const a = window.__TTE__.arena; const fx = a.fx(); const h = a.hitFx(); return { n: fx.numbers.length, b: fx.numberBoxes.length, s: a.shaking() || h.shakeX !== 0 || h.shakeY !== 0 }; })()`);
      if (r.n > 0) live++;
      else await page.evaluate(place);
      boxes = Math.max(boxes, r.b);
      shook ||= r.s;
    }
    console.log(`PARITY training ${mode} ${JSON.stringify({ live, boxes, shook })}`);
    await shot(page, `training-${mode}`);
    expect(live).toBeGreaterThan(0);
    expect(await page.evaluate('document.documentElement.dataset.reduceMotion')).toBe(String(quiet));
    if (quiet) expect({ boxes, shook }).toEqual({ boxes: 0, shook: false });
    else expect(boxes).toBeGreaterThan(0);
  });
}

test('training at Turbo records one clip tick per sim tick', async ({ page }) => {
  await setSettings(page, '', false, true);
  await page.goto('/?seed=7#training');
  await waitForArena(page);
  await waitFor(page, 'the training match to run 50 ticks', `window.__TTE__.arena.tick >= 50`);
  await page.locator('[data-row=clipRecord]').click();
  const start = await page.evaluate<number>(`window.__TTE__.arena.tick`);
  await page.keyboard.down('KeyD');
  await waitFor(page, '200 sim ticks', `window.__TTE__.arena.tick >= ${String(start + 200)}`, { timeout: 120_000 });
  await page.keyboard.up('KeyD');
  await page.locator('[data-row=clipStop]').click();
  const ticks = (await page.evaluate<number>(`window.__TTE__.arena.tick`)) - start;
  const status = await page.locator('[data-row=clipStatus]').innerText();
  console.log(`PARITY turbo clip ${JSON.stringify({ status, simTicks: ticks })}`);
  await shot(page, 'training-turbo-clip');
  const recorded = Number(/(\d+)f/.exec(status)?.[1]);
  expect(recorded / ticks).toBeGreaterThan(0.85);
});

test.describe('online', () => {
  const OUT_DIR = 'node_modules/.tte-e2e-online-tmp-parity';
  let server: PreviewServer | undefined;

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    server = await startPreview(OUT_DIR, { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
  });
  test.afterAll(() => {
    server?.stop();
    server = undefined;
  });

  class RouteSender implements Sender {
    readonly routes = new Map<string, WebSocketRoute>();
    send(conn: string, text: string): void { this.routes.get(conn)?.send(text); }
    close(conn: string, code: number): void { void this.routes.get(conn)?.close({ code }); }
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
      ws.onMessage((m) => { if (typeof m === 'string') void core.handle(name, m, ctx); });
      ws.onClose(() => { sender.routes.delete(name); void core.handleClose(name, ctx); });
    });
  }

  test('quiet settings on page a, default on page b', async ({ browser }) => {
    const origin = server?.origin ?? '';
    const sender = new RouteSender();
    const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
    const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender);
    const contexts: BrowserContext[] = [];
    const pages: Page[] = [];
    for (const name of ['a', 'b']) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      contexts.push(context);
      const page = await context.newPage();
      await serve(page, name, core, sender, ctx);
      await setSettings(page, origin, name === 'a');
      await page.goto(`${origin}/?matchticks=6000&stallticks=3000&ff=netbot#online`);
      pages.push(page);
    }
    const [a, b] = pages as [Page, Page];
    for (const p of pages) await expect(p.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
    await a.locator('#quickFind').click();
    await expect(a.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 20_000 });
    await b.locator('#quickFind').click();
    for (const p of pages) await expect(p.locator('#quickReady')).toBeVisible({ timeout: 20_000 });
    for (const p of pages) await p.locator('#quickReady').click();
    for (const p of pages) await waitForArena(p, { timeout: 90_000 });
    const [quiet, plain] = await Promise.all([watch(a), watch(b)]);
    console.log(`PARITY online quiet ${JSON.stringify(quiet)}`);
    console.log(`PARITY online default ${JSON.stringify(plain)}`);
    await shot(a, 'online-quiet');
    await shot(b, 'online-default');
    for (const c of contexts) await c.close();
    expect(quiet.numberFrames).toBeGreaterThan(0);
    expect(quiet).toMatchObject({ maxBoxes: 0, shook: false });
    expect(plain.maxBoxes).toBeGreaterThan(0);
  });
});
