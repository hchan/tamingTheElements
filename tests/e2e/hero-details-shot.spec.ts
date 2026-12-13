import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// MENU-B look of the hero panel Details disclosure on the Versus picker (desktop width): closed, then open. The PNGs are attached.
test.use({ viewport: { width: 1280, height: 720 } });

test('Versus hero panel: Details disclosure closed and open (screenshots)', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.locator('.heroTile', { hasText: 'Fiara' }).click();
  const details = page.locator('details.heroDetails').first();
  await details.scrollIntoViewIfNeeded();
  const summary = details.locator('summary.heroDetailsTitle');
  await expect(summary).toBeVisible();
  await info.attach('details-closed-page', { body: await page.screenshot(), contentType: 'image/png' });
  await info.attach('details-closed', { body: await details.screenshot(), contentType: 'image/png' });
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await info.attach('details-open-page', { body: await page.screenshot(), contentType: 'image/png' });
  await info.attach('details-open', { body: await details.screenshot(), contentType: 'image/png' });
  expect(errors).toEqual([]);
});
