import { expect, test } from '@playwright/test';
import { fixture, goToHash, seedViaGameMaster, waitForRoute } from './parity/helpers';

// Garrison screen with a seeded 12-hero profile at 1280x720: hover and Tab-focus on a hero tile and on a locked (aria-disabled) mode button.
test.use({ viewport: { width: 1280, height: 720 } });

test('Garrison: hover and focus states with a seeded profile (screenshots)', async ({ page }, info) => {
  await seedViaGameMaster(page, fixture('v0-complete'));
  await goToHash(page, '#garrison');
  await waitForRoute(page, '#garrison');
  const rows = page.locator('#garrisonTable .garrisonRow');
  expect(await rows.count()).toBeGreaterThan(3);
  const shot = async (name: string): Promise<void> => {
    await info.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
    await page.screenshot({ path: `.scratch/garrison-hover-shot/${name}.png` });
  };
  await shot('0-idle');
  await rows.nth(1).hover();
  await shot('1-hero-hover');
  await page.mouse.move(0, 0);
  await rows.first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(rows.first()).toBeFocused();
  await shot('2-hero-focus');
  const locked = page.locator('button[aria-disabled="true"]').first();
  await locked.scrollIntoViewIfNeeded();
  await locked.hover();
  await shot('3-locked-hover');
  await page.mouse.move(0, 0);
  await locked.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(locked).toBeFocused();
  await shot('4-locked-focus');
});
