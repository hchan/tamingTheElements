import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

// Long gate (visual): the final World Tour stage wears the boss splash (idea tour-boss-title-card-splash).
// `holdSplash` keeps the splash up for the shot.
test('tour boss splash shows the final stage card and stays readable', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#main`);
  await page.evaluate(`localStorage.setItem('tte.tour.v1', '{"v":1,"seed":7,"hero":["fiara","rokcore","curomo"],"stage":8,"continues":2,"status":"playing"}')`);
  await page.goto(`${START}&ff=arcade,holdSplash#tour`);
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Fight' }).click();
  const splash = page.locator('#tourSplash');
  await expect(splash).toHaveAttribute('data-boss', 'true');
  // toBeVisible passes for a heading scrolled above the viewport, so the card is also asserted in view (idea boss-splash-final-stage-heading-missing).
  const heading = splash.getByRole('heading', { name: 'Final stage' });
  await expect(heading).toBeVisible();
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(splash.locator('.vsStageName')).toBeInViewport({ ratio: 1 });
  await expect(splash.locator('.vsStageSub')).toBeInViewport({ ratio: 1 });
  await expect(splash.locator('.vsStageSub')).toHaveText('The last boss waits alone.'); // two continues left in this save
  await info.attach('tour-boss-splash', { body: await page.screenshot(), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
