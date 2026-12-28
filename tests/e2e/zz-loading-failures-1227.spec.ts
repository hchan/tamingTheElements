// TEMPORARY confirm run (ideas/brainstorm/loading-failures-1227.md): picks survive Reload page, banner leaves the fight whole. Removed after one run.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ARENA_READY } from './support/wait';

const SHOT_DIR = process.env['SHOT_DIR'];
const chunk = (name: string): RegExp => new RegExp(`/assets/${name}-[\\w-]{8}\\.js`);

test.describe.configure({ timeout: 180_000 });

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
}

const picks = (page: Page): Promise<Record<string, string>> =>
  page.evaluate<Record<string, string>>(`Object.fromEntries([...document.querySelectorAll('#arcadePick select')].map((s) => [s.name, s.value]))`);

async function picker(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('#menu .mainMenuList li button', { hasText: 'Versus' }).click();
  await page.getByLabel('Your race').selectOption({ index: 3 });
  await page.getByLabel('AI race').selectOption({ index: 4 });
  await page.getByRole('radio', { name: /2v2/ }).click();
  await page.getByRole('radio', { name: /^✓?Fire$/ }).click();
}

const arena = (page: Page): Promise<unknown> => page.waitForFunction(ARENA_READY, undefined, { timeout: 60_000 });

test('fight code fails once: Reload page keeps the picks, one Fight click reaches the arena', async ({ page }) => {
  let left = 1;
  await page.route(chunk('phaser-config'), (r) => (left-- > 0 ? r.abort() : r.fallback()));
  await picker(page);
  const before = await picks(page);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await expect(page.locator('[role="alert"]')).toContainText('Part of the game did not load');
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Reload page' }).click()]);
  await expect(page.locator('#arcadePick')).toBeVisible();
  const after = await picks(page);
  console.log(`OBS before ${JSON.stringify(before)}`);
  console.log(`OBS after  ${JSON.stringify(after)}`);
  expect(after).toEqual(before);
  await shot(page, 'f1-picker-after-reload');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await arena(page);
});

test('banner up in a fight: the fight still fits the window', async ({ page }) => {
  await page.route(chunk('trap-view'), (r) => r.abort());
  await picker(page);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await arena(page);
  await expect(page.locator('#storeNotice')).toBeVisible();
  const measure = (): Promise<string> =>
    page.evaluate<string>(`(() => { const bottom = (s) => document.querySelector(s)?.getBoundingClientRect().bottom;
      const lowest = Math.max(...[...document.querySelectorAll('#game *')].map((e) => e.getBoundingClientRect().bottom));
      return JSON.stringify({ window: innerHeight, scroll: document.documentElement.scrollHeight, notice: bottom('#storeNotice'), game: bottom('#game'), canvas: bottom('#game canvas'), lowest }); })()`);
  console.log(`OBS banner at once ${await measure()}`);
  await page.evaluate(() => new Promise((res) => setTimeout(res, 2000)));
  console.log(`OBS banner after 2 s ${await measure()}`);
  await shot(page, 'f2-banner-in-fight');
});
