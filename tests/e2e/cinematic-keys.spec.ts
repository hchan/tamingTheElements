import { expect, test } from '@playwright/test';
import { collectErrors, CINEMATIC_READY } from './parity/helpers';
import { waitFor } from './support/wait';

// After a skip the scene shuts down and clears its probe, so 'finished' is either true or the probe is gone.
const CINEMATIC_DONE = `!window.__TTE__ || !window.__TTE__.cinematic || window.__TTE__.cinematic.finished === true`;

const REPEAT = `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', repeat: true }))`;

test('Escape skips the cinematic; auto-repeat of Enter does nothing', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?ff=cinematicDemo');
  await waitFor(page, 'cinematic ready', CINEMATIC_READY);
  await page.evaluate(REPEAT);
  await page.evaluate(`window.__TTE__.settled()`);
  expect(await page.evaluate<boolean>(`window.__TTE__.cinematic.finished`)).toBe(false);
  await page.keyboard.press('Escape');
  await waitFor(page, 'cinematic finished or shut down after skip', CINEMATIC_DONE);
  expect(errors).toEqual([]);
});

// Enter, NumpadEnter and the other keys are pinned in src/game/cinematics/keys.test.ts; the Escape test above keeps one real key through the scene.
