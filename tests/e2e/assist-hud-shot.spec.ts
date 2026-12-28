import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors } from './parity/helpers';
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
const CHIP = /^ASSIST (ok|\d+s|IN|ON|WAIT|STUN)( · .+)?$/;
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

async function expectClearChips(page: Page): Promise<void> {
  const texts = await hudTexts(page);
  const chips = texts.filter((t) => CHIP.test(t.text));
  expect(chips.length, 'one chip per team').toBe(2);
  for (const c of chips) {
    // Under the bar band and inside the canvas.
    expect(c.y, `${c.text} sits near y 80`).toBeGreaterThan(60);
    expect(c.y + c.h).toBeLessThan(100);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.x + c.w).toBeLessThanOrEqual(1280);
    const cb = { l: c.x + PAD, t: c.y + PAD, r: c.x + c.w - PAD, b: c.y + c.h - PAD };
    for (const o of texts) {
      if (o === c || o.text === '' || o.w === 0) continue;
      expect(overlap(cb, { l: o.x + PAD, t: o.y + PAD, r: o.x + o.w - PAD, b: o.y + o.h - PAD }), `chip "${c.text}" overlaps HUD text "${o.text}"`).toBe(false);
    }
  }
}

// Long gate: visual, takes a shot, no @smoke.
test('2v2: the assist chips are clear of the HUD text, and a called partner comes on screen', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await enterTeamFight(page, 'manual=1&seed=7&ff=arcade');
  await page.evaluate('window.__TTE__.arena.step(110)');
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
  expect(await chipWords(page)).toEqual(['ASSIST ok · G', 'ASSIST ok']);
  await expectClearChips(page);

  await page.evaluate(`window.__TTE__.arena.step(1, [${String(ASSIST)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(24)');
  await frames(page);
  expect((await chipWords(page))[0]).toMatch(/^ASSIST (IN|ON) · G$/);
  await expectClearChips(page);
  await shot(page, info, 'assist-2v2');
  // The partner's body is really drawn (team-fight-play-check-1227: it stayed hidden as a benched hero), and gone once it leaves.
  expect(await drawnBodies(page), 'both point heroes and the called partner').toBe(3);
  await page.setViewportSize({ width: 1024, height: 720 });
  await frames(page);
  await expectClearChips(page);
  await shot(page, info, 'assist-2v2-1024');
  await page.evaluate('window.__TTE__.arena.step(100)');
  await frames(page);
  expect(await drawnBodies(page), 'the partner has left').toBe(2);
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});

// Long gate: real-time fight, no @smoke.
test('2v2: the G key calls the partner', async ({ page }) => {
  test.setTimeout(180_000);
  await enterTeamFight(page, 'seed=7&ff=arcade');
  // The press is refused during the round intro, so press until Player 1's (left) chip leaves "ok".
  await expect
    .poll(async () => { await page.keyboard.press('g', { delay: 100 }); return (await chipWords(page))[0]; }, { message: 'Player 1 chip after pressing G', timeout: 90_000 })
    .toMatch(/^ASSIST (\d+s|IN|ON) · G$/);
});
