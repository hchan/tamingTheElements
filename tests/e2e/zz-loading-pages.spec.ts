import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary: pictures of pages whose code is held back, and the focus during a fight. Removed after one PC run.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';

for (const [route, chunk] of [['tour', /\/tour-[A-Za-z0-9_-]{8}\.js/], ['arcade', /\/arcade-versus-[A-Za-z0-9_-]{8}\.js/], ['tutorial', /\/tutorial-[A-Za-z0-9_-]{8}\.js/], ['training', /\/training-[A-Za-z0-9_-]{8}\.js/], ['guide', /\/guide-[A-Za-z0-9_-]{8}\.js/]] as const) {
  test(`held page ${route}`, async ({ page }) => {
    const errors = collectErrors(page);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route(chunk, async (r) => { await held; await r.continue(); });
    await page.goto(`${START}#main`);
    await page.evaluate(`window.location.hash = '#${route}'`);
    const heading = page.getByRole('heading', { name: 'Loading...' });
    await expect(heading).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${DIR}/zz-held-${route}.png` });
    release();
    await expect(heading).toHaveCount(0);
    await page.unrouteAll({ behavior: 'wait' });
    expect(errors).toEqual([]);
  });
}

test('training stage says loading', async ({ page }) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/phaser-config-[A-Za-z0-9_-]{8}\.js/, async (r) => { await held; await r.continue(); });
  await page.goto(`${START}#training`);
  await expect(page.locator('.trainingLoading')).toBeVisible();
  await page.screenshot({ path: `${DIR}/zz-training-stage.png` });
  release();
  await waitForArena(page);
  await expect(page.locator('.trainingLoading')).toHaveCount(0);
});

test('Tab in a fight runs and leaves the buttons alone', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const active = (): Promise<string> => page.evaluate<string>('document.activeElement.tagName');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await active()).not.toBe('BUTTON');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await active()).not.toBe('BUTTON');
  expect(errors).toEqual([]);
});
