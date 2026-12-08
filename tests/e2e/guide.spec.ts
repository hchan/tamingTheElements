import { expect, test } from '@playwright/test';
import { collectErrors, fixture, seedViaGameMaster, waitForRoute } from './parity/helpers';

test('Help links to the Guide and Back returns to Help', async ({ page }) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await page.goto('/?seed=7');
  await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
  await page.evaluate(`window.location.hash = '#help'`);
  await waitForRoute(page, '#help');
  const menu = page.locator('#menu');
  await menu.getByRole('link', { name: 'Guide' }).click();
  await waitForRoute(page, '#guide');
  await expect(menu.getByRole('heading', { level: 1, name: 'Guide' })).toBeVisible();
  // Wheel, card counts, x1.25 text and banned words are pinned by src/ui/screens/guide.dom.test.ts.
  await menu.getByRole('link', { name: 'Back' }).click();
  await waitForRoute(page, '#help');
  expect(errors).toEqual([]);
});
