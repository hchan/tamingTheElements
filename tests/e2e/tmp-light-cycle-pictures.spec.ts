import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture run for the light/dark cycle go-live; removed after the pictures are looked at.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
type Box = { text: string; x: number; y: number; w: number; h: number };

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
}

async function chipBox(page: Page): Promise<Box> {
  await frames(page);
  const texts = await page.evaluate<Box[]>('window.__TTE__.arena.hudTextSizes()');
  const chip = texts.find((t) => / favoured$/.test(t.text));
  if (!chip) throw new Error(`no chip among ${JSON.stringify(texts.map((t) => t.text))}`);
  console.log(`CHIP ${JSON.stringify(chip)}`);
  return chip;
}

for (const [name, seed, label] of [['day', 18, 'Noon: Fire favoured'], ['night', 4, 'Midnight: Water favoured']] as const) {
  test(`1v1 chip by ${name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    const errors = collectErrors(page);
    await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=${String(seed)}`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(200, [0, 0])');
    expect((await chipBox(page)).text).toBe(label);
    await shot(page, `light-cycle-1v1-${name}`);
    // The widest sky word at the badge's font, to check the room the chip leaves it.
    const wide = await page.evaluate<number>(`(() => { const c = document.createElement('canvas').getContext('2d'); c.font = '18px Georgia, "Times New Roman", serif'; return c.measureText('SKY SANDSTORM').width; })()`);
    console.log(`SKY_SANDSTORM_WIDTH ${String(wide)}`);
    expect(errors).toEqual([]);
  });
}

test('2v2 chip', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors = collectErrors(page);
  await page.addInitScript(`(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
  await page.goto('/?manual=1&seed=18&ff=arcade#arcade');
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(200)');
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await chipBox(page);
  await shot(page, 'light-cycle-2v2');
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
