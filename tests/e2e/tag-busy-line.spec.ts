import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// qa-r65: a Tag press the sim cannot take (the hero is mid-charge, so only `busy` refuses it) used to give no line. The view
// arms a busy line on the press (swap-feedback.ts) and shows SWAP_BUSY_LINE when no tag-in follows within SWAP_BUSY_TICKS
// game ticks. Manual stepping only (`manual=1` starts the arena paused); never a wall-clock wait.

const INTRO = 91;
const BUSY_LINE = "Can't tag right now";

/**
 * Steps `n` live ticks, lets the view's per-frame update arm the busy line, and reads it in the SAME page callback. The line
 * holds while the driver is stepped by hand (docs/TESTING.md); it once ran on the wall clock (nightly d8d6dd8: received "").
 * Phaser's loop rAF is registered first, so one
 * rAF callback of ours runs after that frame's update, with the line freshly shown.
 */
const stepThenRead = (page: Page, n: number): Promise<string> =>
  page.evaluate<string>(`new Promise((r) => { window.__TTE__.arena.stepLive(${String(n)}); requestAnimationFrame(() => r(window.__TTE__.arena.swapNotice())); })`);
const run = (page: Page, expr: string): Promise<unknown> => page.evaluate(expr);
const notice = (page: Page): Promise<string> => page.evaluate<string>(`window.__TTE__.arena.swapNotice()`);

async function fight2v2(page: Page): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('pax');
  await page.getByLabel('Your partner (2v2)').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await run(page, `window.__TTE__.arena.step(${String(INTRO)})`);
}

test('a Tag pressed in the same tick as a Charge is refused as busy and says so', async ({ page }) => {
  const errors = collectErrors(page);
  await fight2v2(page);
  expect(await notice(page)).toBe('');
  // Charge (H) and Tag (3) in one tick: the charge starts, the swap is skipped as busy.
  await page.keyboard.down('KeyH');
  await page.keyboard.down('Digit9');
  await run(page, `window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('Digit9');
  await page.keyboard.up('KeyH');
  expect(await notice(page)).toBe(''); // armed, not yet shown: the grace runs in game ticks
  expect(await stepThenRead(page, 8)).toBe(BUSY_LINE);
  // A slow frame longer than the line's 1.6 s: it holds with the other effects while the driver is stepped (nightly 33db132).
  await run(page, `new Promise((r) => { const t = performance.now(); while (performance.now() - t < 1700); requestAnimationFrame(() => requestAnimationFrame(r)); })`);
  expect(await notice(page)).toBe(BUSY_LINE);
  expect(errors).toEqual([]);
});
