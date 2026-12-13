import { expect, test } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';

// Help screen shot (desktop 1280x720, headless, real build). The PNG is attached to the Playwright report (test-results), not
// committed. Long gate (no @smoke): a few seconds, visual only. See docs/VISUAL-QA.md, "Commands".
test('Help screen shot at 1280x720', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  // Guard: a blank page must fail, so the Help jump nav (and its Controls button) has to be on screen before the shot.
  await expect(page.locator('nav.helpJump').getByRole('button', { name: 'Controls', exact: true })).toBeVisible();
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  await info.attach('help-1280x720-full', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
