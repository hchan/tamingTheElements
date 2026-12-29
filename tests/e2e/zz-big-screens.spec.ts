import { test, type Page } from '@playwright/test';
import { START, waitForReady } from './parity/helpers';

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
  await page.locator('#arcadePick').getByText('3v3 tag team').locator('visible=true').first().click();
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

