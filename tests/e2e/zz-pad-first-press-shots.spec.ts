import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// Temporary: pictures for pad-first-press-1227 with a scripted gamepad. Removed before the branch is handed over.
// Screenshots of a live SwiftShader fight take many seconds each.
test.describe.configure({ timeout: 300_000 });

const PADS = `(() => {
  const pad = { index: 0, id: 'Test pad', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pads = [pad];
  navigator.getGamepads = () => window.__pads.map((p) => ({ index: p.index, id: p.id, connected: true, mapping: p.mapping, axes: [...p.axes], buttons: p.buttons.map((b) => ({ ...b })) }));
})()`;

const set = (page: Page, button: number, on: boolean): Promise<unknown> =>
  page.evaluate(`(() => { const b = window.__pads[0].buttons[${String(button)}]; b.pressed = ${String(on)}; b.value = ${on ? '1' : '0'}; })()`);
const tap = async (page: Page, button: number): Promise<void> => {
  await set(page, button, true);
  await framesN(page, 4);
  await set(page, button, false);
  await framesN(page, 4);
};
const shot = async (page: Page, name: string): Promise<void> => {
  await test.info().attach(name, { body: await page.screenshot({ timeout: 120_000 }), contentType: 'image/png' });
};
const open = async (page: Page): Promise<void> => {
  await page.addInitScript(PADS);
  // A live fight: manual stepping holds the pause itself, so Start would resume instead of pause.
  await page.goto('/?seed=7&ff=arcade#arcade');
  await expect(page.getByLabel('Who plays')).toBeVisible();
  await page.getByLabel('Team').selectOption('1');
};
const fight = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await expect(page.locator('#joinIn')).toBeVisible();
  await framesN(page, 90);
};

test('mouse-only menus: Start on the only pad pauses', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await fight(page);
  const prompt = page.locator('#joinIn');
  await expect(prompt).toHaveText('Press to join in (J)');
  await shot(page, 'first-press-mouse-before');
  await tap(page, 9);
  await expect(page.locator('#pauseOverlay')).toBeVisible();
  await expect(prompt).not.toContainText('Pick your hero');
  await shot(page, 'first-press-mouse-pause');
  expect(errors).toEqual([]);
});

test('keyboard session: a friend presses other buttons first and can still join with Start', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.keyboard.press('Tab');
  await fight(page);
  const prompt = page.locator('#joinIn');
  await expect(prompt).toHaveText('Press to join in (J, or Start on a gamepad)');
  await tap(page, 0);
  await tap(page, 1);
  await expect(prompt).toHaveText('Press to join in (J, or Start on a gamepad)');
  await shot(page, 'first-press-friend-prompt');
  await tap(page, 9);
  await expect(prompt).toContainText('Pick your hero');
  await expect(page.locator('#pauseOverlay')).toBeHidden();
  await shot(page, 'first-press-friend-picker');
  expect(errors).toEqual([]);
});

test('keyboard session: playing with the pad switches to it, and Start pauses', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.keyboard.press('Tab');
  await fight(page);
  const prompt = page.locator('#joinIn');
  await tap(page, 0);
  await tap(page, 1);
  await tap(page, 0);
  await expect(prompt).toHaveText('Press to join in (J)');
  await shot(page, 'first-press-switched');
  await tap(page, 9);
  await expect(page.locator('#pauseOverlay')).toBeVisible();
  await expect(prompt).not.toContainText('Pick your hero');
  await shot(page, 'first-press-switched-pause');
  expect(errors).toEqual([]);
});
