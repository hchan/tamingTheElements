// TEMPORARY picture spec (first-evening-rehearsal-1227): removed in the last commit of the branch. Long gate, no tag.
import { appendFileSync, mkdirSync } from 'node:fs';
import { type BrowserContext, expect, type Page, test, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type RelayEvent, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { characters, collectErrors, waitForReady } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';
import { waitForArena } from './support/wait';

const DIR = '.scratch/shots/fer';
mkdirSync(DIR, { recursive: true });
const log = (line: string): void => {
  appendFileSync(`${DIR}/notes.txt`, `${line}\n`);
};

/** What the page holds that a picture may not show: scroll overflow, controls off screen, visible text. */
const PROBE = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && c.display !== 'none'; };
  const se = document.scrollingElement;
  const off = [...document.querySelectorAll('button, a, select, input, summary')].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < -1; }).map((e) => (e.textContent || e.id).trim().slice(0, 40));
  const cut = [...document.querySelectorAll('#app *, #menu *, #battle *')].filter(vis).filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible').map((e) => (e.textContent || '').trim().slice(0, 60)).filter(Boolean);
  const live = [...document.querySelectorAll('[role=status], [role=alert], [aria-live]')].map((e) => (e.textContent || '').trim()).filter(Boolean);
  return { scroll: [se.scrollWidth, se.scrollHeight], view: [innerWidth, innerHeight], off: off.slice(0, 20), cut: cut.slice(0, 12), live, focus: document.activeElement ? (document.activeElement.id || document.activeElement.textContent || '').trim().slice(0, 40) : '', text: document.body.innerText.replace(/\\s*\\n\\s*/g, ' | ').slice(0, 900) };
})()`;

async function shot(page: Page, name: string): Promise<void> {
  try {
    await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 15_000 });
    log(`${name}: ${JSON.stringify(await page.evaluate(PROBE))}`);
  } catch (e) {
    log(`${name}: SHOT FAILED ${String(e).slice(0, 200)}`);
  }
}

const rest = (page: Page, ms: number): Promise<void> => page.waitForTimeout(ms);

async function hold(page: Page, code: string, ms: number): Promise<void> {
  await page.keyboard.down(code);
  await rest(page, ms);
  await page.keyboard.up(code);
}

/** Sets the life of each hero of `team` that steps in to 0 (the existing test hook) until `done` shows. */
async function knockOut(page: Page, team: number, done: string, pic?: string): Promise<void> {
  let taken = false;
  for (let i = 0; i < 40; i++) {
    if (await page.locator(done).first().isVisible()) return;
    try {
      const [f] = await characters(page, team);
      if (f && f.hp > 0) await page.evaluate(`window.__TTE__.arena && window.__TTE__.arena.setHp(${String(f.id)}, 0)`);
    } catch {
      /* the arena was torn down */
    }
    await rest(page, 700);
    if (i === 4 && pic && !taken) {
      taken = true;
      await shot(page, pic);
    }
  }
  log(`knockOut team ${String(team)}: ${done} never showed`);
  await shot(page, `stuck-${String(team)}-${done.replace(/[^a-z]/gi, '')}`);
}

async function playALittle(page: Page, prefix: string): Promise<void> {
  await hold(page, 'KeyD', 700);
  await hold(page, 'Space', 900);
  await shot(page, `${prefix}-attack`);
  await hold(page, 'Enter', 300);
  await hold(page, 'KeyE', 100);
  await rest(page, 300);
  await hold(page, 'KeyX', 150);
  await rest(page, 250);
  await shot(page, `${prefix}-super-empty`);
  await hold(page, 'KeyD', 500);
  await page.keyboard.down('Space');
  await rest(page, 3500);
  await shot(page, `${prefix}-fight`);
  await page.keyboard.up('Space');
}

async function arena(page: Page, prefix: string): Promise<void> {
  await rest(page, 250);
  await shot(page, `${prefix}-loading`);
  await waitForArena(page);
  await rest(page, 500);
  await shot(page, `${prefix}-intro`);
  await rest(page, 2200);
  await shot(page, `${prefix}-start`);
}

test('tour: a fresh browser, a win, a loss, Continue, quit and resume', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await waitForReady(page);
  await rest(page, 800);
  await shot(page, 't01-menu');
  await page.getByRole('button', { name: 'World Tour' }).click();
  await expect(page.locator('#tourPick')).toBeVisible();
  await rest(page, 500);
  await shot(page, 't02-pick');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await expect(page.locator('#tourStage')).toBeVisible();
  await rest(page, 500);
  await shot(page, 't03-stage1');
  await page.locator('#tourFight').click();
  await rest(page, 300);
  await shot(page, 't04-splash');
  await arena(page, 't05');
  await playALittle(page, 't06');
  await page.keyboard.press('Escape');
  await rest(page, 300);
  await shot(page, 't07-pause');
  await page.locator('#pauseResume').click();
  await knockOut(page, 1, '#tourStage, #tourLost, #bonusStage', 't08-round-won');
  await rest(page, 500);
  await shot(page, 't09-stage2');

  // A loss and its Continue.
  await page.locator('#tourFight').click();
  await arena(page, 't10');
  await knockOut(page, 0, '#tourLost, #tourStage', 't11-round-lost');
  await rest(page, 500);
  await shot(page, 't12-lost');
  await page.locator('#tourContinue').click();
  await rest(page, 800);
  await shot(page, 't13-after-continue');
  if (await page.locator('#tourFight').isVisible()) await page.locator('#tourFight').click();
  await arena(page, 't14');
  await knockOut(page, 1, '#tourStage, #tourLost, #bonusStage');
  await rest(page, 500);
  await shot(page, 't15-stage3');

  // Quit to the menu mid-fight and resume.
  await page.locator('#tourFight').click();
  await waitForArena(page);
  await rest(page, 1500);
  await page.keyboard.press('Escape');
  await rest(page, 300);
  await shot(page, 't16-pause');
  await page.locator('#pauseExit').click();
  await rest(page, 1200);
  await shot(page, 't17-menu-after-quit');
  await page.getByRole('button', { name: 'World Tour' }).click();
  await rest(page, 800);
  await shot(page, 't18-resume-card');
  if (await page.locator('#tourResumeRun').isVisible()) await page.locator('#tourResumeRun').click();
  await rest(page, 800);
  await shot(page, 't19-resumed');
  await page.reload();
  await waitForReady(page);
  await rest(page, 800);
  await shot(page, 't20-reloaded');
  log(`tour errors: ${JSON.stringify(errors)}`);
});

test('versus: 3v3 pick, tag, assist, result and rematch', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await waitForReady(page);
  await page.getByRole('button', { name: 'Versus' }).click();
  await expect(page.locator('#arcadePick')).toBeVisible();
  await rest(page, 600);
  await shot(page, 'v01-pick');
  await page.getByRole('radio', { name: '3v3 tag team' }).click();
  await rest(page, 300);
  await shot(page, 'v02-3v3');
  for (const n of ['Fiara', 'Pax', 'Curomo']) {
    await page.locator('.heroTile', { hasText: n }).first().click();
    await rest(page, 250);
  }
  await shot(page, 'v03-three-picked');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await arena(page, 'v04');
  await playALittle(page, 'v05');
  await hold(page, 'Digit9', 150);
  await rest(page, 500);
  await shot(page, 'v06-tag');
  await hold(page, 'KeyG', 150);
  await rest(page, 500);
  await shot(page, 'v07-assist');
  await hold(page, 'Digit0', 150);
  await rest(page, 900);
  await shot(page, 'v08-tag2');
  await rest(page, 5000);
  await shot(page, 'v09-later');
  await knockOut(page, 1, '#arcadeResults', 'v10-round-won');
  await rest(page, 800);
  await shot(page, 'v11-result');
  await page.locator('#arcadeRematch').click();
  await arena(page, 'v12-rematch');
  await knockOut(page, 0, '#arcadeResults');
  await rest(page, 800);
  await shot(page, 'v13-lost-result');
  await page.locator('#arcadeChange').click();
  await rest(page, 800);
  await shot(page, 'v14-change');
  log(`versus errors: ${JSON.stringify(errors)}`);
});

test('1920x1080: menu, hero pick, fight and result', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await waitForReady(page);
  await rest(page, 800);
  await shot(page, 'h01-menu');
  await page.getByRole('button', { name: 'World Tour' }).click();
  await rest(page, 700);
  await shot(page, 'h02-tour-pick');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await rest(page, 700);
  await shot(page, 'h03-stage');
  await page.goto('/#arcade');
  await expect(page.locator('#arcadePick')).toBeVisible();
  await rest(page, 700);
  await shot(page, 'h04-versus-pick');
  await page.getByRole('radio', { name: '3v3 tag team' }).click();
  await page.getByRole('button', { name: 'Fight!' }).click();
  await arena(page, 'h05');
  await knockOut(page, 1, '#arcadeResults');
  await rest(page, 800);
  await shot(page, 'h06-result');
  log(`1080 errors: ${JSON.stringify(errors)}`);
});

// Online: two contexts against the in-repo RelayCore behind a placeholder host; nothing leaves the machine.
const ONLINE_URL = 'https://relay.example.invalid';
const OUT_DIR = 'node_modules/.tte-e2e-first-evening';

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
      if (sender.routes.get(name) === ws) sender.routes.delete(name);
      void core.handleClose(name, ctx);
    });
  });
}

test('online: host, join, fight, rematch, one side leaves', async ({ browser }) => {
  test.setTimeout(300_000);
  const server: PreviewServer = await startPreview(OUT_DIR, { ...process.env, VITE_ONLINE_URL: ONLINE_URL });
  const opened: BrowserContext[] = [];
  try {
    const sender = new RouteSender();
    const events: RelayEvent[] = [];
    const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
    const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { lobby: true, rematch: true, onEvent: (e) => { events.push(e); } });
    const errs: string[][] = [];
    const [a, b] = (await Promise.all(
      ['a', 'b'].map(async (name) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
        opened.push(context);
        const page = await context.newPage();
        errs.push(collectErrors(page));
        await serve(page, name, core, sender, ctx);
        await page.goto(`${server.origin}/?matchticks=250`);
        await waitForReady(page);
        return page;
      }),
    )) as [Page, Page];
    await a.getByRole('button', { name: 'Online' }).click();
    await rest(a, 2000);
    await shot(a, 'o01-online-a');
    await a.getByRole('button', { name: 'Host a game' }).click();
    await rest(a, 1500);
    await shot(a, 'o02-hosting-a');
    await b.getByRole('button', { name: 'Online' }).click();
    await rest(b, 3000);
    await shot(b, 'o03-list-b');
    await b.getByRole('button', { name: /^Join/ }).first().click();
    await rest(b, 2500);
    await shot(a, 'o04-pick-a');
    await shot(b, 'o05-pick-b');
    await a.locator('#quickReady').click();
    await rest(a, 800);
    await shot(a, 'o06-waiting-a');
    await b.locator('#quickReady').click();
    for (const p of [a, b]) await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 40_000 });
    await rest(a, 1500);
    await shot(a, 'o07-match-a');
    await shot(b, 'o08-match-b');
    await hold(a, 'KeyD', 800);
    await hold(a, 'Space', 800);
    await shot(a, 'o09-attack-a');
    await a.locator('#quickMenu').click();
    await rest(a, 400);
    await shot(a, 'o10-match-menu-a');
    await a.locator('#quickMenu').click();
    await a.keyboard.press('Escape');
    await rest(a, 500);
    await shot(a, 'o11-escape-a');
    for (const p of [a, b]) await expect(p.locator('#quickAgain')).toBeVisible({ timeout: 90_000 });
    await rest(a, 800);
    await shot(a, 'o12-ended-a');
    await shot(b, 'o13-ended-b');
    await a.locator('#quickAgain').click();
    await rest(a, 1500);
    await shot(a, 'o14-again-a');
    await shot(b, 'o15-offer-b');
    await b.locator('#quickAgain').click();
    await rest(b, 3000);
    await shot(a, 'o16-rematch-a');
    await shot(b, 'o17-rematch-b');
    for (const p of [a, b]) if (await p.locator('#quickReady').isVisible()) await p.locator('#quickReady').click();
    for (const p of [a, b]) await expect(p.locator('#quickMenu')).toBeVisible({ timeout: 40_000 });
    await rest(a, 2000);
    await shot(a, 'o18-second-match-a');
    await a.locator('#quickMenu').click();
    if (!(await a.locator('#quickLeave').isVisible())) await a.locator('#quickMenu').click();
    await a.locator('#quickLeave').click();
    await rest(a, 1500);
    await shot(a, 'o19-left-a');
    await rest(b, 3000);
    await shot(b, 'o20-peer-left-b-early');
    await expect(b.locator('#quickAgain')).toBeVisible({ timeout: 60_000 }).catch(() => { log('b never got an end screen'); });
    await rest(b, 800);
    await shot(b, 'o21-peer-left-b');
    log(`online events: ${JSON.stringify(events)}`);
    log(`online errors: ${JSON.stringify(errs)}`);
  } finally {
    for (const c of opened) await c.close();
    server.stop();
  }
});
