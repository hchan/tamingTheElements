import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// Versus select: a hero locking into a team slot marks that slot with data-reveal (element glow). Shot after two picks.
test('Versus select shows the lock-in reveal on a freshly picked slot (1280x720 screenshot)', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByRole('radio', { name: '2v2 tag team' }).click();
  const tiles = page.locator('#arcadePick .heroGrid .heroTile');
  await expect(tiles.first()).toBeVisible();
  await tiles.filter({ hasText: 'Fiara' }).click();
  await tiles.filter({ hasText: 'Treenoc' }).click();
  const revealed = page.locator('.teamStack .tsRow[data-reveal]');
  await expect(revealed.first()).toBeVisible();
  await expect(revealed.first()).toHaveAttribute('data-reveal', /^(fire|water|air|earth)$/);
  const out = process.env['SHOT_DIR'];
  const path = out ? `${out}/team-reveal.png` : info.outputPath('team-reveal.png');
  await page.screenshot({ path });
  await info.attach('team-reveal', { path, contentType: 'image/png' });
  expect(errors).toEqual([]);
});
