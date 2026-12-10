import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

// Long gate (visual, not @smoke): the Loading heading of the Versus battle wears the `loading` splash under the shared scrim
// (idea loading-screen-splash-backdrop). The battle chunks are held back a few seconds so the Loading screen stays up for the shot.
test('loading heading shows the splash and stays readable', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route(/arcade-setup|phaser-config/, async (route) => {
    await new Promise((r) => setTimeout(r, 6000));
    await route.continue();
  });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  const heading = page.locator('#battle > .heading');
  await expect(heading).toHaveText('Loading...');
  await expect(heading).toHaveAttribute('data-splash', 'loading');
  await expect.poll(() => heading.getAttribute('style')).toContain('loading-');
  await info.attach('loading-screen', { body: await page.screenshot(), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
