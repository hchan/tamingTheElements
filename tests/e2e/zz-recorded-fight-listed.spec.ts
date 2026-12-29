import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Temporary (recorded-fights-listed-1228): a page left during the K.O. banner still lists the fight, and it plays to its end.
const STEP_TO_END = `(() => { const a = window.__TTE__.arena; for (let i = 0; i < 400; i++) { const t = a.tick; a.stepLive(100); if (a.tick - t < 100) return a.tick; } return -1; })()`;
const COUNT = `new Promise((resolve, reject) => {
  const r = indexedDB.open('tte-replays');
  r.onerror = () => reject(r.error);
  r.onsuccess = () => {
    const q = r.result.transaction('replays').objectStore('replays').count();
    q.onsuccess = () => resolve([q.result, !!document.getElementById('arcadeRematch')]);
  };
})`;

test('a recorded Versus fight left during the K.O. banner is listed and plays to its end', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade,record#arcade`);
  await page.getByLabel('AI level').selectOption('hard');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);

  const ticks = await page.evaluate<number>(STEP_TO_END);
  expect(ticks).toBeGreaterThan(0);
  // Stored already, with the results screen not up yet.
  expect(await page.evaluate<[number, boolean]>(COUNT)).toEqual([1, false]);

  await page.goto('/?ff=arcade#replay');
  await page.getByRole('button', { name: /^#1 \(/ }).click();
  await waitFor(page, 'replay viewer arena scene', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replay2x').click();
  await expect(page.locator('#replayStatus')).toHaveText('Replay finished', { timeout: 300_000 });
  expect(await page.evaluate<number>(`window.__TTE__.arena.tick`)).toBe(ticks);
  expect(errors).toEqual([]);
});
