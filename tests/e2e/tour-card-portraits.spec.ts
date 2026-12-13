import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';

// idea-b66: every face on the World Tour stage card is a painted portrait (Large), one style. The screenshot is attached to the report.
test('tour stage card shows painted portraits only at 1280x720', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await expect(page.locator('#tourStage .tsRoster .tsFace').first()).toBeVisible();
  const bgs = await page.evaluate<string[]>(
    `[...document.querySelectorAll('#tourStage .tsFace')].map(e => e.style.backgroundImage)`,
  );
  expect(bgs.length).toBeGreaterThan(0);
  for (const b of bgs) expect(b).toContain('Large.png');
  await testInfo.attach('stage-1280x720', { body: await page.screenshot(), contentType: 'image/png' });
  expect(errors).toEqual([]);
});
