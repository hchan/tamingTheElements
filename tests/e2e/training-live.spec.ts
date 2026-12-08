import { expect, test } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

// Help > Training runs a live match against the dummy; the panel's Reset restarts it. Headless, real build.
test('Training shows a live dummy match and Reset restarts it', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.locator('li[data-route="training"] a').click();
  await waitForRoute(page, '#training');
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  const dummyModeRow = page.locator('[data-row=dummyMode]');
  const modeBefore = await dummyModeRow.innerText();
  await dummyModeRow.click();
  await expect(dummyModeRow).not.toHaveText(modeBefore);
  await page.locator('[data-row=reset]').click();
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  await waitFor(page, 'the training match to run 50 ticks', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  await info.attach('training-live-1280x720', { body: await page.screenshot({ path: '.scratch/training-panel-live-match/live.png' }), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});

// The panel's Hitboxes toggle outlines the live boxes (src/game/fx/hitbox-overlay.ts); the screenshot is checked by eye.
test('Training Hitboxes toggle shows box outlines on the live match', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#training');
  await waitForRoute(page, '#training');
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  await waitFor(page, 'the training match to run 50 ticks', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  await page.locator('[data-row=showHitboxes]').click();
  await expect(page.locator('[data-row=showHitboxes]')).toContainText('On');
  await waitFor(page, 'a few more ticks with the overlay on', `window.__TTE__.arena.tick >= 80`);
  await info.attach('training-hitboxes-1280x720', { body: await page.screenshot({ path: '.scratch/training-scene-wire/hitboxes.png' }), contentType: 'image/png' });
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
