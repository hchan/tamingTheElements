// TEMPORARY (idea wall-dust-online-break-pictured-1229): takes pictures, then is removed. Long gate, never @smoke.
import { mkdirSync } from 'node:fs';
import { type BrowserContext, type Page, type TestInfo, type WebSocketRoute } from '@playwright/test';
import { captureConsole, expect, test } from './support/test';
import { RelayCore, type RelayCtx, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { Cmd } from '../../src/core/sim/commands';
import { collectErrors } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';
import { frames, waitForArena } from './support/wait';

const DIR = process.env['SHOT_DIR'] ?? '.scratch/walldust-shots';

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });
test.describe.configure({ retries: 0 });

interface Cam { centerX: number; camZoom: number; scrollX: number; centerY: number; viewHeight: number }
interface Ch { id: number; team: number; x: number; y: number; w: number; h: number; hp: number }
interface Net { side: number; simTick: number; desync: unknown; status: string; stats: { rollbacks: number } }
const camera = (p: Page): Promise<Cam> => p.evaluate<Cam>('window.__TTE__.arena.camera()');
const chars = (p: Page): Promise<Ch[]> => p.evaluate<Ch[]>('window.__TTE__.arena.characters()');
const net = (p: Page): Promise<Net> => p.evaluate<Net>('window.__TTE__.net()');
const pops = (p: Page): Promise<readonly string[]> => p.evaluate<readonly string[]>('window.__TTE__.arena.defence().then((d) => (d ? d.pops : []))');
const step = (p: Page, n: number, cmd = 0): Promise<unknown> => p.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(cmd)}, 0])`);

async function settleCamera(p: Page): Promise<void> {
  let last = Number.NaN;
  for (let i = 0; i < 40; i++) {
    await frames(p);
    const c = await camera(p);
    if (Math.abs(c.centerX - last) < 0.5) return;
    last = c.centerX;
  }
}

async function shot(p: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await settleCamera(p);
  const png = await p.screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  console.log(`SHOT ${name} cam ${JSON.stringify(await camera(p))} chars ${JSON.stringify(await chars(p))}`);
}

interface CcCounts { puffs: number; started: { puff: number } }
const cc = (p: Page): Promise<CcCounts> => p.evaluate<CcCounts>('window.__TTE__.arena.ccFx()');

interface Wall { name: string; hero: string; h: [number, number, number]; f: [number, number, number]; cmd: number; bounce: number }
// Positions and bounce ticks from a headless run of the same demo match (playfield x 0..1920).
const WALLS: readonly Wall[] = [
  { name: 'left', hero: 'fiara', h: [340, 360, 4], f: [40, 360, 0], cmd: Cmd.secondary, bounce: 45 },
  { name: 'right', hero: 'fiara', h: [1500, 360, 0], f: [1816, 360, 4], cmd: Cmd.secondary, bounce: 44 },
];

// The mid-arena lunge (no puff) and the held and corrected online views were pictured by the first run.
test('wall-bounce dust on the left wall and the right wall', async ({ page }, info) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  for (const w of WALLS) {
    await page.goto(`/?ff=arenaDemo,arcade&manual=1&hero=${w.hero}&foe=pax`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await step(page, 120);
    const [m, f] = await chars(page);
    if (!m || !f) throw new Error('no heroes');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(m.id)}, ${w.h.join(',')}); a.place(${String(f.id)}, ${w.f.join(',')}); })()`);
    const lunge = w.name === 'lunge';
    let done = 0;
    if (!lunge) {
      await step(page, 1, w.cmd);
      done = 1;
      await step(page, w.bounce - 15 - done);
      done = w.bounce - 15;
    }
    await page.evaluate('window.__TTE__.arena.ageFx(true)');
    let puffSeen = 0;
    const shots = lunge ? [2, 8] : [w.bounce + 2, w.bounce + 6];
    while (done < (shots[1] ?? 0)) {
      await step(page, 1, done === 0 ? w.cmd : 0);
      done++;
      await frames(page);
      puffSeen = Math.max(puffSeen, (await cc(page)).puffs);
      if (shots.includes(done)) await shot(page, info, `wall-${w.name}-t${String(done)}`);
    }
    const counts = await cc(page);
    console.log(`WALL ${w.name} puffSeen ${String(puffSeen)} ${JSON.stringify(counts.started)}`);
    if (lunge) {
      expect.soft(puffSeen, 'no puff on a lunge').toBe(0);
      expect.soft(counts.started.puff, 'no puff started on a lunge').toBe(0);
    } else expect.soft(puffSeen, `a puff on the ${w.name} wall`).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

const ONLINE_URL = 'https://relay.example.invalid';

test.describe('online', () => {
  let server: PreviewServer | undefined;
  let origin = '';
  const opened: BrowserContext[] = [];

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    server = await startPreview('node_modules/.tte-e2e-online-walldust', { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
    origin = server.origin;
  });
  test.afterAll(() => { server?.stop(); });
  test.afterEach(async () => { for (const c of opened.splice(0)) await c.close(); });

  /** The relay's frames to a page; `hold` keeps those to page a back, so a has to predict and then correct. */
  class RouteSender implements Sender {
    readonly routes = new Map<string, WebSocketRoute>();
    hold = false;
    private held: string[] = [];
    send(conn: string, text: string): void {
      if (this.hold && conn === 'a') this.held.push(text);
      else this.routes.get(conn)?.send(text);
    }
    release(): void {
      this.hold = false;
      for (const t of this.held.splice(0)) this.routes.get('a')?.send(t);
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
      ws.onMessage((msg) => { if (typeof msg === 'string') void core.handle(name, msg, ctx); });
      ws.onClose(() => {
        sender.routes.delete(name);
        void core.handleClose(name, ctx);
      });
    });
  }

  /** Both pages to `tick`, in turns and in short chunks, so neither runs past what the rollback window covers. */
  async function runTo(pages: readonly Page[], tick: number): Promise<void> {
    for (let i = 0; i < 600; i++) {
      let behind = false;
      for (const p of pages) {
        // The evaluate round trip alone delivers the relay frames; two animation frames a turn cost the 5-minute limit.
        const at = (await net(p)).simTick;
        if (at >= tick) continue;
        behind = true;
        await step(p, Math.min(4, tick - at));
      }
      if (!behind) return;
    }
    throw new Error(`the match never reached tick ${String(tick)}`);
  }

  async function press(p: Page, key: string): Promise<void> {
    await p.keyboard.down(key);
    await step(p, 1);
    await p.keyboard.up(key);
  }

  test('the remote hero breaks a stun with Run: BREAK FREE and the trail on both screens, after a correction', async ({ browser }) => {
    test.setTimeout(300_000);
    const sender = new RouteSender();
    let n = 0;
    // The one 2^32 draw that is used here is the match seed: 7, as in the headless run; the rest stay distinct.
    const ctx: RelayCtx = { now: () => Date.now(), randomInt: (max) => (max === 0x100000000 ? 7 : ++n % max) };
    const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender);
    const pages: Page[] = [];
    const errors: string[][] = [];
    for (const name of ['a', 'b']) {
      // SwiftShader steps far faster small; the pages go to 1280x720 for the pictures.
      const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
      opened.push(context);
      const page = await context.newPage();
      captureConsole(page, test.info(), name);
      errors.push(collectErrors(page));
      await serve(page, name, core, sender, ctx);
      await page.goto(`${origin}/?manual=1&stallticks=1500#online`);
      pages.push(page);
    }
    const [a, b] = pages as [Page, Page];
    for (const p of pages) await expect(p.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
    await a.locator('#quickFind').click();
    await expect(a.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 20_000 });
    await b.locator('#quickFind').click();
    for (const p of pages) await expect(p.locator('#quickReady')).toBeVisible({ timeout: 20_000 });
    await a.locator('#quickRace1').selectOption('fiara');
    await b.locator('#quickRace1').selectOption('echo');
    await a.locator('#quickReady').click();
    await b.locator('#quickReady').click();
    for (const p of pages) {
      await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 30_000 });
      await waitForArena(p);
      await p.evaluate('window.__TTE__.arena.ageFx(true)'); // wall-clock bursts age as in live play; the cues are tick based
      await p.evaluate('document.activeElement && document.activeElement.blur()');
    }
    expect((await net(a)).side).toBe(0);

    await runTo(pages, 130);
    await press(a, 'Enter');
    await step(b, 1);
    await runTo(pages, 197);
    console.log(`STUN a ${JSON.stringify(await chars(a))} b ${JSON.stringify(await chars(b))}`);

    sender.hold = true;
    await press(b, 'Backquote');
    await step(a, 1);
    for (let i = 0; i < 7; i++) {
      await frames(b);
      await step(b, 1);
      await frames(a);
      await step(a, 1);
    }
    await frames(b);
    console.log(`HELD a tick ${String((await net(a)).simTick)} pops ${JSON.stringify(await pops(a))} b tick ${String((await net(b)).simTick)} pops ${JSON.stringify(await pops(b))}`);
    expect.soft(await pops(a), 'a has not heard of the break yet').not.toContain('BREAK FREE');
    expect.soft(await pops(b), 'b shows its own break').toContain('BREAK FREE');

    const before = (await net(a)).stats.rollbacks;
    sender.release();
    await frames(a);
    await frames(a);
    await step(a, 1);
    await step(b, 1);
    await frames(a);
    await frames(b);
    console.log(`RELEASED a ${JSON.stringify(await net(a))} pops ${JSON.stringify(await pops(a))} b ${JSON.stringify(await net(b))} pops ${JSON.stringify(await pops(b))}`);
    expect.soft((await net(a)).stats.rollbacks, 'a corrected').toBeGreaterThan(before);
    expect.soft(await pops(a), 'BREAK FREE on a').toContain('BREAK FREE');
    expect.soft(await pops(b), 'BREAK FREE on b').toContain('BREAK FREE');

    await runTo(pages, 216);
    for (const p of pages) await p.setViewportSize({ width: 1280, height: 720 });
    for (const p of pages) { await frames(p); await frames(p); }
    console.log(`RUN a ${JSON.stringify(await chars(a))} pops ${JSON.stringify(await pops(a))} b ${JSON.stringify(await chars(b))} pops ${JSON.stringify(await pops(b))}`);
    await shot(a, test.info(), 'online-run-a');
    await shot(b, test.info(), 'online-run-b');
    for (const p of pages) expect.soft((await net(p)).desync, 'no desync').toBeFalsy();
    expect(errors.flat()).toEqual([]);
  });
});

