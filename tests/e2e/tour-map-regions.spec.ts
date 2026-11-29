import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// World Tour map regions strip (sf-world-map-tour slice 2): element regions with a status word each and the path to the boss.
// Long gate: visual check, one page load, not core path.
test('World Tour map lists element regions with words for status and the path to the boss', async ({ page }) => {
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
  await page.locator('#tourStage').screenshot({ path: '.scratch/sf-world-map-tour2/map.png' });
});
