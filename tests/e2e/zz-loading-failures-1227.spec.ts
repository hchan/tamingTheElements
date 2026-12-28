// TEMPORARY probe (ideas/brainstorm/loading-failures-1227.md): records what a player sees for each loading failure. Removed after one run.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type Route } from '@playwright/test';
import { ARENA_READY } from './support/wait';

const SHOT_DIR = process.env['SHOT_DIR'];
const chunk = (name: string): RegExp => new RegExp(`/assets/${name}-[\\w-]{8}\\.js`);

test.describe.configure({ timeout: 180_000 });

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
}

const STATE = `(() => { const q = (s) => document.querySelector(s); const n = q('#storeNotice');
  return JSON.stringify({ hash: location.hash, arena: !!(${ARENA_READY}), alert: q('[role="alert"]')?.innerText, cause: q('[data-cause]')?.getAttribute('data-cause'),
    notice: n && !n.hidden ? n.innerText : undefined, h: [...document.querySelectorAll('h1,h2.heading')].map((e) => e.textContent).slice(0, 4),
    back: !!q('[data-loading-back]'), mine: q('select[name="player"]')?.value, foe: q('select[name="enemy"]')?.value, canvas: !!q('#game canvas') }); })()`;

async function say(page: Page, tag: string): Promise<void> {
  console.log(`OBS ${tag}: ${await page.evaluate<string>(STATE)}`);
}

/** Waits (never fails the test) until the arena, an error page or a notice is up. */
async function settle(page: Page, tag: string, ms = 60_000): Promise<void> {
  await page
    .waitForFunction(`(${ARENA_READY}) || !!document.querySelector('[role="alert"] h1') || !!document.querySelector('#storeNotice:not([hidden])')`, undefined, { timeout: ms })
    .catch(() => { console.log(`OBS ${tag}: NOTHING after ${String(ms)} ms`); });
  await say(page, tag);
}

function watch(page: Page, pattern: RegExp): { n: number } {
  const seen = { n: 0 };
  page.on('request', (r) => { if (pattern.test(r.url())) seen.n++; });
  return seen;
}

/** Fails the first `times` requests that match, then lets them through. */
async function failFirst(page: Page, pattern: RegExp, times: number, how: (r: Route) => Promise<void> = (r) => r.abort()): Promise<void> {
  let left = times;
  await page.route(pattern, (r) => (left-- > 0 ? how(r) : r.fallback()));
}

async function menu(page: Page, url = '/'): Promise<void> {
  await page.goto(url);
  await expect(page.locator('#menu .mainMenuList li button').first()).toBeVisible();
}
const go = (page: Page, name: string): Promise<void> => page.locator('#menu .mainMenuList li button', { hasText: name }).click();
const fight = (page: Page): Promise<void> => page.getByRole('button', { name: 'Fight!' }).click();

async function picker(page: Page): Promise<void> {
  await go(page, 'Versus');
  await page.getByLabel('Your race').selectOption({ index: 3 });
  await page.getByLabel('AI race').selectOption({ index: 4 });
  await say(page, 'picked');
}

async function reloadAndFight(page: Page, tag: string): Promise<void> {
  const button = page.getByRole('button', { name: 'Reload page' }).first();
  if (!(await button.isVisible())) {
    console.log(`OBS ${tag}: no Reload button`);
    return;
  }
  await Promise.all([page.waitForEvent('load'), button.click()]);
  await expect(page.locator('#menu .mainMenuList, #menu select').first()).toBeVisible();
  await say(page, `${tag} after Reload`);
  if (!(await page.getByRole('button', { name: 'Fight!' }).isVisible())) await go(page, 'Versus');
  await say(page, `${tag} picker after Reload`);
  await fight(page);
  await settle(page, `${tag} fight after Reload`);
}

test('a1 fight code fails once', async ({ page, browser }) => {
  console.log(`OBS browser ${browser.version()}`);
  const seen = watch(page, chunk('phaser-config'));
  await failFirst(page, chunk('phaser-config'), 1);
  await menu(page);
  await picker(page);
  await fight(page);
  await settle(page, 'a1 first');
  await shot(page, 'a1-error');
  await page.getByRole('link', { name: 'Back to menu' }).click();
  await picker(page);
  await fight(page);
  await settle(page, 'a1 again without reload');
  console.log(`OBS a1 requests for the chunk: ${String(seen.n)}`);
  await reloadAndFight(page, 'a1');
});

test('a2 sim prefetch fails once at the menu, then the network is fine', async ({ page }) => {
  const seen = watch(page, chunk('sim'));
  await failFirst(page, chunk('sim'), 1);
  await menu(page);
  await expect.poll(() => seen.n).toBeGreaterThan(0);
  await picker(page);
  await fight(page);
  await settle(page, 'a2');
  console.log(`OBS a2 requests for the chunk: ${String(seen.n)}`);
  await reloadAndFight(page, 'a2');
});

test('a3 Versus screen code fails once', async ({ page }) => {
  const seen = watch(page, chunk('arcade-versus'));
  await failFirst(page, chunk('arcade-versus'), 1);
  await menu(page);
  await go(page, 'Versus');
  await settle(page, 'a3 first');
  await go(page, 'Versus');
  await page.waitForFunction(`!!document.querySelector('select[name="player"]') || location.hash === '#main'`);
  await say(page, 'a3 again without reload');
  console.log(`OBS a3 requests for the chunk: ${String(seen.n)}`);
  await reloadAndFight(page, 'a3');
});

test('a4 one fight view file fails once', async ({ page }) => {
  await failFirst(page, chunk('trap-view'), 1);
  await menu(page);
  await picker(page);
  await fight(page);
  await settle(page, 'a4');
  await expect(page.locator('#game canvas')).toBeVisible();
  await shot(page, 'a4-notice-in-fight');
  await reloadAndFight(page, 'a4');
});

test('b fight code takes 30 s', async ({ page }) => {
  await page.route(chunk('phaser-config'), async (r) => {
    await new Promise((res) => setTimeout(res, 30_000));
    await r.fallback();
  });
  await menu(page);
  await picker(page);
  await fight(page);
  await expect(page.locator('[data-loading-back]')).toBeVisible();
  await say(page, 'b waiting');
  await shot(page, 'b-waiting');
  await settle(page, 'b end', 90_000);
});

test('c fight code gone (404)', async ({ page }) => {
  await menu(page);
  await picker(page);
  const gone = (r: Route): Promise<void> => r.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' });
  await failFirst(page, chunk('arcade-setup'), 1, gone);
  await failFirst(page, chunk('phaser-config'), 1, gone);
  await fight(page);
  await settle(page, 'c first');
  await reloadAndFight(page, 'c');
});

for (const [tag, times] of [['d1 one picture fails once', 1], ['d2 fighter picture fails twice', 2]] as const) {
  test(tag, async ({ page }) => {
    await menu(page);
    await picker(page);
    const mine = await page.getByLabel('Your race').inputValue();
    const pictures: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/img/')) pictures.push(r.url().split('/assets/img/')[1] ?? '');
    });
    const count = new Map<string, number>();
    await page.route(/\/assets\/img\/.*\.(png|webp)/i, (r) => {
      const url = r.request().url();
      const file = url.split('/').pop()?.toLowerCase() ?? '';
      if (!file.includes(mine.toLowerCase())) return r.fallback();
      const n = (count.get(url) ?? 0) + 1;
      count.set(url, n);
      return n <= times ? r.abort() : r.fallback();
    });
    await fight(page);
    await settle(page, tag);
    console.log(`OBS ${tag}: hero ${mine}; failed ${JSON.stringify([...count])}; pictures ${String(pictures.length)} ${JSON.stringify(pictures.filter((p) => p.toLowerCase().includes(mine.toLowerCase())))}`);
    await shot(page, tag.slice(0, 2));
    if (times === 2) await reloadAndFight(page, tag);
  });
}

test('d3 pictures take 20 s', async ({ page }) => {
  await menu(page);
  await picker(page);
  await page.route(/\/assets\/img\/hud\/actions\.png/, async (r) => {
    await new Promise((res) => setTimeout(res, 20_000));
    await r.fallback();
  });
  await fight(page);
  await expect(page.locator('#game a.menuButton')).toBeVisible({ timeout: 30_000 });
  await say(page, 'd3 waiting');
  await shot(page, 'd3-waiting');
  await settle(page, 'd3 end', 90_000);
});

test('d4 sound files fail once each', async ({ page }) => {
  const count = new Map<string, number>();
  await page.route(/\.(ogg|mp3|m4a|wav)(\?|$)/, (r) => {
    const n = (count.get(r.request().url()) ?? 0) + 1;
    count.set(r.request().url(), n);
    return n === 1 ? r.abort() : r.fallback();
  });
  await menu(page, '/?ff=audio');
  await picker(page);
  await fight(page);
  await settle(page, 'd4');
  console.log(`OBS d4: ${String(count.size)} sound files failed once`);
});

test('e1 offline at the menu, then back', async ({ page, context }) => {
  await menu(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await go(page, 'Versus');
  await settle(page, 'e1 offline');
  await shot(page, 'e1-offline');
  await context.setOffline(false);
  await go(page, 'Versus');
  await page.waitForFunction(`!!document.querySelector('select[name="player"]') || location.hash === '#main'`);
  await say(page, 'e1 online again without reload');
  await reloadAndFight(page, 'e1');
});

test('e2 offline on the picker, then back', async ({ page, context }) => {
  await menu(page);
  await picker(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await fight(page);
  await settle(page, 'e2 offline');
  await shot(page, 'e2-offline');
  await context.setOffline(false);
  await say(page, 'e2 back online');
  await reloadAndFight(page, 'e2');
});
