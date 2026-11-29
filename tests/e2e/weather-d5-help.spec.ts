import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { collectErrors, waitForRoute } from './parity/helpers';

// Help "Sky" lesson (weather D5). SHOT_DIR=<dir> also saves a screenshot of the lesson; visual only.
const SHOT_DIR = process.env['SHOT_DIR'];

test('Help lists the Sky lesson without banned words', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  const sky = page.locator('.helpSteps li', { hasText: /^Sky\./ });
  await expect(sky).toBeVisible();
  await expect(sky).toContainText('SKY badge');
  await expect(sky).not.toContainText(/classic|arcade|ruleset|capture/i);
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await sky.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOT_DIR}/help-sky.png` });
  }
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
