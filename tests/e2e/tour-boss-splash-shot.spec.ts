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
  await expect(splash.getByRole('heading', { name: 'Final stage' })).toBeVisible();
  await expect(splash.locator('.vsStageSub')).toContainText('no second chance');
  await info.attach('tour-boss-splash', { body: await page.screenshot(), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
