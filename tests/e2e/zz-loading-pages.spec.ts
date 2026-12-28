import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary: pictures of Training's loading line and the two-player texts. Removed after one PC run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const past = (page: Page): Promise<unknown> => page.evaluate('window.__TTE__.arena.step(160)');

test('training stage says loading', async ({ page }) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/training-setup-[A-Za-z0-9_-]{8}\.js/, async (r) => { await held; await r.continue(); });
  await page.goto(`${START}#training`);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${DIR}/zz-training-stage.png` });
  await expect(page.locator('.trainingLoading')).toBeVisible();
  release();
  await waitForArena(page);
  await expect(page.locator('.trainingLoading')).toHaveCount(0);
});

test('join picker names the keys', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('1');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await past(page);
  await page.keyboard.press('j');
  await expect(page.locator('.joinInTitle')).toBeVisible();
  await page.screenshot({ path: `${DIR}/zz-join-picker.png` });
  expect(errors).toEqual([]);
});

test('first card with two players', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption('1');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await past(page);
  await expect(page.locator('#firstRunHint')).toBeVisible({ timeout: 25_000 });
  await page.screenshot({ path: `${DIR}/zz-two-player-card.png` });
  expect(errors).toEqual([]);
});
