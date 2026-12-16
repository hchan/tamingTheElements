import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { frames, waitForArena } from './support/wait';

// Real-match shot of the assist chip (assist-hud-shot): ?ff=assist forces the sim flag yAssist on (dev and test builds only; ASSIST_ENABLED stays
// false). Words ASSIST ok / 3s / IN / ON sit at y 80 under each bar; the chip must not overlap any other HUD text. Same helpers as cc-dr-chip-shot.spec.ts.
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

// Long gate: visual, takes a shot, no @smoke.
test('assist chip under each bar with yAssist forced on, clear of the other HUD text', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?manual=1&seed=7&ff=arcade,assist#arcade');
  await page.getByLabel('Your race').selectOption('cyclonius');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate('window.__TTE__.arena.step(91)');
  await frames(page);
  const canvas = await page.locator('#game canvas').boundingBox();
  const k = (canvas?.width ?? 1280) / 1280;
  const texts = (await page.evaluate<Box[]>('window.__TTE__.arena.hudTextSizes()')).map((t) => ({ ...t, x: t.x / k, y: t.y / k, w: t.w / k, h: t.h / k }));
  await info.attach('hud-texts.json', { body: JSON.stringify(texts), contentType: 'application/json' });
  await shot(page, info, 'assist-chip');
  const chips = texts.filter((t) => /^ASSIST (ok|\d+s|IN|ON)$/.test(t.text));
  expect(chips.map((c) => c.text).length, 'one chip per team').toBe(2);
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
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
