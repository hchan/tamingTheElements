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
  const xsOf = (): Promise<Record<number, number>> =>
    page.evaluate<Record<number, number>>(`Object.fromEntries(window.__TTE__.arena.characters().map((c) => [c.id, c.x]))`);
  const preRecord = await xsOf();
  await page.keyboard.down('KeyD');
  await waitFor(page, 'about 40 ticks to be recorded', `window.__TTE__.arena.tick >= ${String(startTick + 40)}`);
  await page.keyboard.up('KeyD');
  // The recorded input is "right" (KeyD): the character it moved right is the player, the other one is the dummy.
  const postRecord = await xsOf();
  const playerId = Object.keys(postRecord).map(Number).find((id) => (postRecord[id] ?? 0) - (preRecord[id] ?? 0) >= 8);
  expect(playerId, 'holding KeyD while recording moves the player right').toBeDefined();
  await page.locator('[data-row=clipStop]').click();
  await expect(status).toHaveText(/^Dummy clip: \d+f \(\d+\.\ds\)$/);
  await expect(page.locator('[data-row=clipClear]')).toHaveCount(1);

  // Choose Playback; the player is idle now, so a character that moves is the dummy.
  const mode = page.locator('[data-row=dummyMode]');
  for (let i = 0; i < 6 && !/Playback/.test(await mode.innerText()); i++) await mode.click();
  await expect(mode).toContainText('Playback');
  const before = await xsOf();
  // Playback mirrors the recorded "right" for the foe: only the dummy moves, and it moves left; the idle player stays put.
  await waitFor(
    page,
    'the dummy to move left under clip playback',
    `window.__TTE__.arena.characters().some((c) => c.id !== ${String(playerId)} && (${JSON.stringify(before)}[c.id] ?? c.x) - c.x >= 8)`,
  );
  const after = await xsOf();
  const dummyId = Object.keys(after).map(Number).find((id) => id !== playerId);
  expect((before[dummyId ?? -1] ?? 0) - (after[dummyId ?? -1] ?? 0), 'the dummy moved left (the mirrored clip)').toBeGreaterThanOrEqual(8);
  expect(Math.abs((after[playerId ?? -1] ?? 0) - (before[playerId ?? -1] ?? 0)), 'the idle player did not move').toBeLessThan(8);

  await page.locator('[data-row=clipClear]').click();
  await expect(status).toHaveText('Dummy clip: none');
  await expect(page.locator('[data-row=clipClear]')).toHaveCount(0);
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
