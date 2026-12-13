import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// World Tour map regions strip (sf-world-map-tour slice 2): element regions with a status word each and the path to the boss.
// Long gate: visual check, one page load, not core path.
test('World Tour map lists element regions with words for status and the path to the boss', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  const regions = page.locator('#tourRegions li');
  await expect(regions).toHaveCount(5);
  await expect(regions.first()).toContainText(/cleared, Next$/);
  await expect(regions.last()).toContainText('(Boss)');
  await expect(page.locator('#tourRegions .tsPathToBoss')).toHaveText('8 stages to the boss.');
  // tour-map-svg-hidden-in-card: the winding-path SVG is shown on the card, not display:none.
  const box = await page.locator('#tourStage #tourMap > svg').boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(100);
  expect(box?.height ?? 0).toBeGreaterThan(50);
  await page.locator('#tourStage').screenshot({ path: '.scratch/tour-map-svg/stage1.png' });
  expect(errors).toEqual([]);
});

test('World Tour map picture stays visible mid-tour with regions cleared', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#main`);
  await page.evaluate(`localStorage.setItem('tte.tour.v1', '{"v":1,"seed":7,"hero":["fiara","rokcore","curomo"],"stage":4,"continues":2,"status":"playing"}')`);
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('#tourPins li[data-state="cleared"]').first()).toBeVisible();
  const box = await page.locator('#tourStage #tourMap > svg').boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(100);
  expect(box?.height ?? 0).toBeGreaterThan(50);
  await page.locator('#tourStage').screenshot({ path: '.scratch/tour-map-svg/mid.png' });
  expect(errors).toEqual([]);
});
