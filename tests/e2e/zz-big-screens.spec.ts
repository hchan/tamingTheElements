import { test, type Page } from '@playwright/test';
import { START, characters, waitForReady } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary: the after-pictures of the big desktop sizes. Removed in a later commit.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';

/** Stylesheets loaded lazily and CSS background art are not in document.images: wait for both before a picture. */
async function settle(page: Page): Promise<void> {
  await page.waitForFunction(`[...document.querySelectorAll('link[rel=stylesheet]')].every((l) => l.sheet)`);
  await page.evaluate(String.raw`Promise.all([...document.querySelectorAll('*')].flatMap((n) => [...getComputedStyle(n).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map((m) => { const i = new Image(); i.src = m[1]; return i.decode().catch(() => undefined); })))`);
  await page.evaluate(`document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`);
}

async function shot(page: Page, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: `${DIR}/${name}.png`, timeout: 120_000 });
}

async function open(page: Page, w: number, h: number, hash: string): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${START}&ff=arcade${hash}`);
  await waitForReady(page);
  await page.evaluate(`window.__TTE__.settled()`);
}

test('big screens after: menus', async ({ page }) => {
  test.slow();
  await open(page, 3840, 2160, '#versus');
  await shot(page, 'after-versus-3840');
  await open(page, 2560, 1300, '#versus');
  await page.getByText('3v3 tag team').click();
  await page.locator('#arcadePick .heroGrid .heroTile').nth(2).click();
  await shot(page, 'after-versus-3v3-2560x1300');
  await open(page, 3840, 2160, '#play');
  await page.locator('#tourPick .heroGrid .heroTile').nth(2).click();
  await shot(page, 'after-tour-pick-3840');
  await open(page, 2560, 1300, '#play');
  await page.locator('#tourPick .heroGrid .heroTile').nth(2).click();
  await shot(page, 'after-tour-pick-2560x1300');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.locator('#tourStage').waitFor();
  await page.evaluate(`window.__TTE__.settled()`);
  await shot(page, 'after-tour-stage-2560x1300');
});

async function fight(page: Page, url: string, me: string): Promise<void> {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto(url);
  await page.getByLabel('Your race').selectOption(me);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

test('big screens after: rain on the far side and the join-in box', async ({ page }) => {
  test.slow();
  await fight(page, `${START}&ff=arcade,fastAnnounce#arcade`, 'curomo');
  await page.evaluate(`window.__TTE__.arena.step(91)`);
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, 1300, 360, 0); a.place(${String(foe.id)}, 1700, 360, 4); a.setWeatherCharge(0, 1000); a.step(1, [${String(1 << 14)}, 0]); a.step(60); })()`);
  await settle(page);
  await page.evaluate(`window.__TTE__.arena.step(20)`);
  await shot(page, 'after-rain-3440');
  await page.keyboard.press('j');
  await page.locator('.joinInPick').waitFor();
  await shot(page, 'after-join-pick-3440');
});
