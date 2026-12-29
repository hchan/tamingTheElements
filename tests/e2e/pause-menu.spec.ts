import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Pause menu in a local fight (QA r24): Escape pauses; Resume, Restart and Quit to menu.
const shotDir = process.env['SHOT_DIR'];

// No manual=1 (START): that holds the sim paused with the user reason, so Escape would resume instead of pausing.
async function enterFight(page: Page): Promise<void> {
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
}

test('Escape pauses a local fight and shows Resume, Restart and Quit to menu', { tag: '@smoke' }, async ({ page }) => {
  const errors = collectErrors(page);
  await enterFight(page);
  await page.keyboard.press('Escape');
  await waitFor(page, 'game paused', `window.__TTE__.state().paused === true`);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#pauseHint')).toContainText('Escape');
  await expect(page.locator('#pauseResume')).toBeFocused();
  await expect(page.locator('#pauseRestart')).toBeVisible();
  await expect(page.locator('#pauseExit')).toHaveText('Quit to menu');
  if (shotDir) await page.screenshot({ path: `${shotDir}/pause-desktop.png` });
  // The key list stands beside the buttons and the whole dialog fits the window without scrolling.
  await expect(page.locator('#pauseKeys')).toContainText('Attack');
  expect(await page.evaluate<number>(`(() => { const d = document.querySelector('.pauseDialog'); return d.scrollHeight - d.clientHeight; })()`)).toBeLessThanOrEqual(0);
  const tick = await page.evaluate<number>(`window.__TTE__.state().tick`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  expect(await page.evaluate<number>(`window.__TTE__.state().tick`)).toBe(tick);
  // Tab stays inside the dialog.
  await page.keyboard.press('Tab');
  await expect(page.locator('#pauseRestart')).toBeFocused();
  await page.keyboard.press('Escape');
  await waitFor(page, 'game unpaused', `window.__TTE__.state().paused === false`);
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test('the fight pauses with the dialog when the window loses focus', async ({ page }) => {
  const errors = collectErrors(page);
  await enterFight(page);
  // Playwright emulates focus, so the event is sent by hand.
  await page.evaluate(`window.dispatchEvent(new Event('blur'))`);
  await waitFor(page, 'game paused', `window.__TTE__.state().paused === true`);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(`window.dispatchEvent(new Event('blur'))`); // a second loss must not resume it
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('#pauseResume').click();
  await waitFor(page, 'game unpaused', `window.__TTE__.state().paused === false`);
  expect(errors).toEqual([]);
});

test('Restart starts the fight again', async ({ page }) => {
  const errors = collectErrors(page);
  await enterFight(page);
  await page.keyboard.press('Escape');
  await waitFor(page, 'game paused', `window.__TTE__.state().paused === true`);
  await page.locator('#pauseRestart').click();
  await waitForArena(page);
  await waitFor(page, 'game unpaused', `window.__TTE__.state().paused === false`);
  await expect(page.locator('#pauseOverlay')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Quit to menu leaves the fight', async ({ page }) => {
  const errors = collectErrors(page);
  await enterFight(page);
  await page.keyboard.press('Escape');
  await page.locator('#pauseExit').click();
  await waitFor(page, 'main menu mounted', `window.__TTE__.state().mountedRoute === '#main'`);
  expect(errors).toEqual([]);
});
