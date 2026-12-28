import { mkdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// TEMPORARY (focus-ring-foe-label-1227): after-fix pictures. Deleted after use.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
test.describe.configure({ timeout: 300_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('after: hero tile focus ring', async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  for (const [hash, root] of [['arcade', '#arcadePick'], ['tour', '#tourPick']] as const) {
    await page.goto(`${START}&ff=arcade#${hash}`);
    const tiles = page.locator(`${root} .heroGrid .heroTile`);
    await tiles.first().waitFor();
    for (const contrast of [false, true]) {
      await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: '${String(contrast)}', reduceMotion: 'true' })`);
      const tag = `${hash}-${contrast ? 'hc' : 'normal'}`;
      for (const [name, i] of [['first', 0], ['lastrow', 18]] as const) {
        await tiles.nth(i).focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await frames(page);
        await page.screenshot({ path: `${DIR}/after-ring-${tag}-${name}.png` });
      }
    }
  }
});

for (const contrast of [false, true]) {
  test(`after: FOE label ${contrast ? 'high contrast' : 'normal'}`, async ({ page }) => {
    mkdirSync(DIR, { recursive: true });
    await page.goto(`${START}&ff=arcade#settings`);
    if (contrast) {
      await page.getByLabel('High contrast').check();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await waitFor(page, 'main menu mounted', `window.__TTE__.state().mountedRoute === '#main'`);
    }
    await page.evaluate(`window.location.hash = '#arcade'`);
    await page.getByLabel('Your race').selectOption('kindrel');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    expect(await page.evaluate<string>(`String(document.documentElement.dataset.highContrast)`)).toBe(String(contrast));
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`window.__TTE__.arena.step(200)`);
    await frames(page);
    const tag = contrast ? 'hc' : 'normal';
    await page.screenshot({ path: `${DIR}/after-foe-${tag}.png` });
    await page.screenshot({ path: `${DIR}/after-foe-${tag}-crop.png`, clip: { x: 640, y: 0, width: 640, height: 90 } });
  });
}

// One picture for docs/qa: the FOE header (normal) over the high-contrast focused first tile and its neighbours.
test('after: combined picture', async ({ page }) => {
  await page.goto(`${START}&ff=arcade#arcade`);
  const tiles = page.locator('#arcadePick .heroGrid .heroTile');
  await tiles.first().waitFor();
  await page.evaluate(`Object.assign(document.documentElement.dataset, { highContrast: 'true', reduceMotion: 'true' })`);
  await tiles.first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await frames(page);
  const ring = await page.screenshot({ clip: { x: 280, y: 206, width: 440, height: 100 } });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('kindrel');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(200)`);
  await frames(page);
  const foe = await page.screenshot({ clip: { x: 840, y: 0, width: 440, height: 80 } });
  const src = (b: Buffer): string => `data:image/png;base64,${b.toString('base64')}`;
  await page.setContent(`<body style="margin:0;background:#000;width:880px"><img style="display:block;width:880px" src="${src(foe)}"><img style="display:block;width:880px;margin-top:8px" src="${src(ring)}"></body>`);
  await page.setViewportSize({ width: 880, height: 368 });
  await page.screenshot({ path: `${DIR}/after-combined.png` });
  expect(readFileSync(`${DIR}/after-combined.png`).length).toBeGreaterThan(1000);
});
