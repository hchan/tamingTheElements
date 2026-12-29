// TEMPORARY (idea slow-or-failed-loading-1229): pictures of a failing first load. Removed before the final commit.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const OUT = process.env['SHOT_DIR'] ?? 'test-results/slow-load';
const ENTRY_CSS = /\/assets\/index-[^/]*\.css$/;
const shot = async (page: Page, name: string): Promise<void> => {
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${name}.png` });
};
// The menu has taken the page over.
const menuUp = '!document.getElementById("loadingMessage") && !!document.querySelector("#menu button")';
const background = 'getComputedStyle(document.body).backgroundColor';

test('style file dropped once: the menu is styled and nothing is said', async ({ page }) => {
  let n = 0;
  await page.route(ENTRY_CSS, async (route) => {
    if (++n === 1) await route.abort('connectionreset');
    else await route.continue();
  });
  await page.goto('/');
  await page.waitForFunction(menuUp);
  await page.waitForTimeout(1500);
  console.log('dropped once: requests', n, 'background', await page.evaluate(background));
  await shot(page, 'css-dropped-once');
  expect(n).toBe(2);
  expect(await page.evaluate(background)).not.toBe('rgba(0, 0, 0, 0)');
  await expect(page.getByText('did not load')).toHaveCount(0);
});

test('style file missing: said once with Reload page over the unstyled menu', async ({ page }) => {
  let n = 0;
  await page.route(ENTRY_CSS, async (route) => {
    n++;
    await route.fulfill({ status: 404, body: '' });
  });
  await page.goto('/');
  await page.waitForFunction(menuUp);
  await page.waitForTimeout(1500);
  console.log('missing: requests', n, 'background', await page.evaluate(background));
  await shot(page, 'css-missing');
  await expect(page.getByRole('alert').filter({ hasText: 'Part of the game did not load. Reload the page to fix it.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload page' })).toBeVisible();
});

test('held first load: what is on screen', async ({ page }) => {
  await page.route(/\/assets\/index-[^/]*\.js$/, () => undefined);
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForTimeout(2500);
  await shot(page, 'held-js');
});

test('gamepad section file missing: said in Key Bindings', async ({ page }) => {
  await page.route(/\/assets\/pad-bindings-section-[^/]*\.js$/, (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/#keyBindings');
  const said = page.getByText('This part could not load. Reload the page.');
  await expect(said).toBeVisible();
  await said.scrollIntoViewIfNeeded();
  await shot(page, 'pad-section-missing');
});
