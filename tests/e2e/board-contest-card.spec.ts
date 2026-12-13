import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';
import { waitFor } from './support/wait';

// `__TTE__.board.contest` (ideas/done/archon-board-contest-test-hook.md): resolves one contest so the result card shows.
// Shot goes to .scratch/board-demo/ (or $SHOT_DIR).
const raf2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const DIR = process.env['SHOT_DIR'] ?? '.scratch/board-demo';

test('board result card shows after a resolved contest', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${START}&ff=boardDemo&seed=1`);
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await waitFor(page, 'the Board test hook', 'window.__TTE__?.board !== undefined');
  await page.evaluate(raf2);
  const before = await canvas.screenshot();
  const started = await page.evaluate('window.__TTE__.board.contest(true, 37, 0)');
  expect(started).toBe(true);
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const png = await canvas.screenshot({ path: `${DIR}/board-result-card.png` });
  await info.attach('board-result-card', { body: png, contentType: 'image/png' });
  expect(png.equals(before)).toBe(false);
  expect(errors).toEqual([]);
  await page.evaluate('window.__TTE__.settled()');
});

async function openBoard(page: import('@playwright/test').Page): Promise<import('@playwright/test').Locator> {
  await page.goto(`${START}&ff=boardDemo&seed=1`);
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await waitFor(page, 'the Board test hook', 'window.__TTE__?.board !== undefined');
  return canvas;
}

// Doubt 1 (ideas/done/archon-board-input-and-announcer-checks.md): a tap shorter than one frame must still dismiss the card.
test('board result card closes on a key tap shorter than one frame', async ({ page }) => {
  const canvas = await openBoard(page);
  expect(await page.evaluate('window.__TTE__.board.contest(true, 37, 0)')).toBe(true);
  await page.evaluate(raf2);
  const withCard = await canvas.screenshot();
  // keydown and keyup in one synchronous task: the key is never held across a frame. Taps before the card's
  // minimum on-screen time are ignored by the scene, so keep tapping until the card closes.
  await expect
    .poll(
      async () => {
        await page.evaluate(`(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
        })()`);
        await page.evaluate(raf2);
        return (await canvas.screenshot()).equals(withCard);
      },
      { timeout: 4000, message: 'a sub-frame key tap closes the result card' },
    )
    .toBe(false);
  await page.evaluate('window.__TTE__.settled()');
});

// Doubt 2: a second announcer line inside the gap is queued; the scene must flush it.
test('board announcer line queued inside the gap is spoken later', async ({ page }) => {
  await openBoard(page);
  expect(await page.evaluate('window.__TTE__.board.contest(true, 37, 0)')).toBe(true);
  await expect.poll(async () => page.locator('#liveRegion').textContent(), { timeout: 2000, message: 'live region speaks the contest result' }).not.toBe('');
  const first = await page.locator('#liveRegion').textContent();
  expect(await page.evaluate('window.__TTE__.board.contest(false, 0, 20)')).toBe(true);
  await expect.poll(async () => page.locator('#liveRegion').textContent(), { timeout: 4000, message: 'live region updates for the next contest' }).not.toBe(first);
  await page.evaluate('window.__TTE__.settled()');
});
