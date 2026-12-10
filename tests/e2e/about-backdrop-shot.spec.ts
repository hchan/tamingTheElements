import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

// Long gate (visual): About wears the credits splash under the shared scrim and its text stays readable
// (ideas backdrop-screenshots-verify, tour-boss-and-about-shot-specs).
test('about shows the credits backdrop with readable text', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}#about`);
  await expect.poll(() => page.locator('.heading').first().getAttribute('data-splash'), { message: 'about heading wears the credits splash' }).toBe('credits');
  await expect(page.locator('.aboutPanel')).toBeVisible();
  await expect(page.locator('.contactLink').first()).toBeVisible();
  // The credits list sits below the fold at 720p: every credit line must be visible in the shot (idea about-screenshot-credits-cut-off).
  const lastCredit = page.locator('.creditsList li').last();
  await expect(lastCredit).toBeVisible();
  await lastCredit.scrollIntoViewIfNeeded();
  await expect(lastCredit, 'last credit line is inside the captured viewport').toBeInViewport({ ratio: 0.95 });
  await info.attach('about-credits', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
