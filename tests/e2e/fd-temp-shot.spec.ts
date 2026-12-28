import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { frames, waitForArena } from './support/wait';

// Real-match shot of the partner assist in a 2v2 (assist-hud-shot, assist-golive-1227): no test flag, the launcher sets yAssist
// for a team fight. Words ASSIST ok / 3s / IN / ON sit at y 80 under each bar; the player's own chip also names the key ("· G"),
// the computer's does not; the chip must not overlap any other HUD text.
// Same helpers as cc-dr-chip-shot.spec.ts.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
}

type Box = { text: string; x: number; y: number; w: number; h: number; ox: number; oy: number };
// Measured Phaser text boxes include a 2 px stroke pad on every side; compare the glyph areas (box shrunk by that pad).
const PAD = 2;
const overlap = (a: { l: number; t: number; r: number; b: number }, b: { l: number; t: number; r: number; b: number }): boolean => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const CHIP = /^(?:NO )?ASSIST ?(ok|\d+s|IN|ON)?( · .+)?$/;
/** Cmd.assist (command bit 17). */
const ASSIST = 1 << 17;

/** HUD text boxes in the 1280 wide logical space. */
async function hudTexts(page: Page): Promise<Box[]> {
  const canvas = await page.locator('#game canvas').boundingBox();
  const k = (canvas?.width ?? 1280) / 1280;
  return (await page.evaluate<Box[]>('window.__TTE__.arena.hudTextSizes()')).map((t) => ({ ...t, x: t.x / k, y: t.y / k, w: t.w / k, h: t.h / k }));
}
/** The chips' words, left side first. */
const chipWords = async (page: Page): Promise<string[]> => (await hudTexts(page)).filter((t) => CHIP.test(t.text)).sort((a, b) => a.x - b.x).map((t) => t.text);

/** How many fighter body images are on screen. */
const drawnBodies = (page: Page): Promise<number> => page.evaluate<number>('window.__TTE__.arena.fx().tints.length');

async function enterTeamFight(page: Page, query: string): Promise<void> {
  // The first-run card times itself out after a wall-clock 2500 ms; stretch that one timer so the Got it tap cannot miss
  // (as fight-hud-shots.spec.ts).
  await page.addInitScript(`(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a);
  })()`);
  await page.goto(`/?${query}#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
}


test('temp pictures: held tag during an assist, and no assist with the partner out', async ({ page }, info) => {
  test.setTimeout(300_000);
  await enterTeamFight(page, 'manual=1&seed=7&ff=arcade');
  await page.evaluate('window.__TTE__.arena.step(110)');
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await shot(page, info, 'fd-1-ready');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(ASSIST)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(24)');
  await shot(page, info, 'fd-2-assisting');
  console.log(JSON.stringify((await hudTexts(page)).map((t) => t.text)));
  let words: string[] = [];
  for (let i = 0; i < 80; i++) {
    await page.evaluate('window.__TTE__.arena.step(60)');
    await frames(page);
    words = await chipWords(page);
    if (words.some((w) => w.startsWith('NO '))) break;
  }
  await shot(page, info, 'fd-3-partner-out');
  expect(words.join(' | ')).toContain('NO ASSIST');
});
