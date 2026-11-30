import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// qa-r65: a Tag press the sim cannot take (the hero is mid-charge, so only `busy` refuses it) used to give no line. The view
// arms a busy line on the press (swap-feedback.ts) and shows SWAP_BUSY_LINE when no tag-in follows within SWAP_BUSY_TICKS
// game ticks. Manual stepping only (`manual=1` starts the arena paused); never a wall-clock wait.

const INTRO = 91;
const BUSY_LINE = "Can't tag right now";

/** The busy check runs in the view's per-frame update, so let two frames render after a manual step. */
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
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
  await page.keyboard.down('Digit3');
  await run(page, `window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('Digit3');
  await page.keyboard.up('KeyH');
  expect(await notice(page)).toBe(''); // armed, not yet shown: the grace runs in game ticks
  await run(page, `window.__TTE__.arena.stepLive(8)`);
  await frames(page);
  expect(await notice(page)).toBe(BUSY_LINE);
  expect(errors).toEqual([]);
});
