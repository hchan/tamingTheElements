import { expect, test } from '@playwright/test';
import { frames } from './support/wait';

// Throwaway: screenshot of the Tour pick screen at 720p.
test.use({ viewport: { width: 1280, height: 720 } });

test('tour pick screen at 720p hides the intro line', async ({ page }) => {
  await page.goto('/?manual=1&seed=7#tour');
  await page.locator('#tourPick').waitFor();
  await frames(page);
  await test.info().attach('tour-pick-720', { body: await page.screenshot(), contentType: 'image/png' });
  await expect(page.locator('#tourPick .tourIntro')).toBeHidden();
});
