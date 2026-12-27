import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { frames, framesN, waitForArena } from './support/wait';

// TEMPORARY screenshot spec for assist-in-fight-key-hint; removed before the branch is handed over.
const ASSIST = 1 << 17;
const URL = '/?manual=1&seed=7&ff=arcade';

async function stretchHint(page: Page): Promise<void> {
  await page.addInitScript(`(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
}
async function fight(page: Page): Promise<void> {
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(110)');
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
}
const chips = async (page: Page): Promise<string[]> =>
  (await page.evaluate<{ text: string; x: number }[]>('window.__TTE__.arena.hudTextSizes()')).filter((t) => t.text.startsWith('ASSIST')).sort((a, b) => a.x - b.x).map((t) => t.text);

async function both(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
  mkdirSync(dir, { recursive: true });
  for (const width of [1280, 1024]) {
    await page.setViewportSize({ width, height: 720 });
    await framesN(page, 4);
    const png = await page.locator('#game canvas').screenshot({ path: `${dir}/${name}-${String(width)}.png` });
    await info.attach(`${name}-${String(width)}`, { body: png, contentType: 'image/png' });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await framesN(page, 4);
}

test('tmp: G claimed by Tag 2 (the words as before this change)', async ({ page }, info) => {
  test.setTimeout(180_000);
  await stretchHint(page);
  await page.goto(`${URL}#keyBindings`);
  await page.locator('#bind-slot4-0').click();
  await page.keyboard.press('KeyG');
  await expect(page.locator('#bind-slot4-0')).toHaveText('G');
  await page.evaluate("window.location.hash = '#arcade'");
  await fight(page);
  expect(await chips(page)).toEqual(['ASSIST ok', 'ASSIST ok']);
  await both(page, info, 'before-no-key');
});

test('tmp: default keys, then a pad in use', async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.addInitScript(`(() => {
    window.__padDown = false;
    navigator.getGamepads = () => [{ connected: true, index: 0, id: 'stub', mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__padDown && i === 8, value: window.__padDown && i === 8 ? 1 : 0 })) }];
  })()`);
  await stretchHint(page);
  await page.goto(`${URL}#arcade`);
  await fight(page);
  expect(await chips(page)).toEqual(['ASSIST ok · G', 'ASSIST ok']);
  await both(page, info, 'after-ready');
  await page.evaluate('window.__padDown = true');
  await framesN(page, 6);
  await page.evaluate('window.__padDown = false');
  await framesN(page, 6);
  expect(await chips(page)).toEqual(['ASSIST ok · G or flick right stick', 'ASSIST ok']);
  await both(page, info, 'after-pad-ready');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(ASSIST)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(200)');
  await frames(page);
  await both(page, info, 'after-pad-later');
});
