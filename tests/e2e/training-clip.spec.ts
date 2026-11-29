import { expect, test } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

// Training clip rows (src/game/app/training-clip.ts): Record, hold a key, Stop, Playback moves the dummy, Clear empties the slot.
// Headless, real build; waits are on sim state (__TTE__), never on time.
test('Training clip rows record a clip, play it on the dummy and clear it', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#training');
  await waitForRoute(page, '#training');
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  await waitFor(page, 'the training match to run 50 ticks', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  const status = page.locator('[data-row=clipStatus]');
  await expect(status).toHaveText('Dummy clip: none');
  await expect(page.locator('[data-row=clipClear]')).toHaveCount(0);

  await page.locator('[data-row=clipRecord]').click();
  await expect(status).toHaveText('Dummy clip: recording...');
  const startTick = await page.evaluate<number>(`window.__TTE__.arena.tick`);
  await page.keyboard.down('KeyD');
  await waitFor(page, 'about 40 ticks to be recorded', `window.__TTE__.arena.tick >= ${String(startTick + 40)}`);
  await page.keyboard.up('KeyD');
  await page.locator('[data-row=clipStop]').click();
  await expect(status).toHaveText(/^Dummy clip: \d+f \(\d+\.\ds\)$/);
  await expect(page.locator('[data-row=clipClear]')).toHaveCount(1);

  // Choose Playback; the player is idle now, so a character that moves is the dummy.
  const mode = page.locator('[data-row=dummyMode]');
  for (let i = 0; i < 6 && !/Playback/.test(await mode.innerText()); i++) await mode.click();
  await expect(mode).toContainText('Playback');
  const xsOf = (): Promise<Record<number, number>> =>
    page.evaluate<Record<number, number>>(`Object.fromEntries(window.__TTE__.arena.characters().map((c) => [c.id, c.x]))`);
  const before = await xsOf();
  await waitFor(
    page,
    'a character to move under clip playback',
    `window.__TTE__.arena.characters().some((c) => Math.abs(c.x - (${JSON.stringify(before)}[c.id] ?? c.x)) >= 8)`,
  );

  await page.locator('[data-row=clipClear]').click();
  await expect(status).toHaveText('Dummy clip: none');
  await expect(page.locator('[data-row=clipClear]')).toHaveCount(0);
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
