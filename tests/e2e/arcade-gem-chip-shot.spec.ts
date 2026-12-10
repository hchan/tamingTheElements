import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// The HUD buff chip of an active element gem (ideas/brainstorm/element-gems-g4.md): the active hero stands on an untaken gem of
// its stage element, so the sim hands it a power-up, and the HUD shows the chip word, whole seconds and drain bar. The shot of the
// arena goes to .scratch/gem-chip/ (or $SHOT_DIR) and is attached. manual=1 holds the sim. Long gate (visual).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/gem-chip';
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const CHIP_WORDS = ['HOMING', 'DOUBLE', 'GIANT', 'SHARDS', 'TIDAL', 'BUBBLE', 'BOULDER', 'SKIN', 'QUAKE', 'GUST', 'TAILWIND', 'SLIPSTREAM'];

interface HudText { text: string; x: number; y: number; w: number; h: number; px: number }

test('a gem buff shows its chip word and seconds in the HUD', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate(FRAMES);
  const s = await page.evaluate<{ gems: readonly { x: number; y: number }[] } | undefined>('window.__TTE__.arena.gems()');
  const gem = s?.gems[0];
  if (!gem) throw new Error('no untaken gem');
  await page.evaluate(`window.__TTE__.arena.place(0, ${String(gem.x)}, ${String(gem.y)}, 0)`);
  await page.evaluate('window.__TTE__.arena.step(3, [0, 0])');
  await page.evaluate(FRAMES);
  await page.evaluate(FRAMES);
  const texts = await page.evaluate<HudText[]>('window.__TTE__.arena.hudTextSizes()');
  const chip = texts.find((t) => CHIP_WORDS.some((w) => t.text.includes(w)));
  expect(chip, `no chip word in ${JSON.stringify(texts.map((t) => t.text))}`).toBeDefined();
  mkdirSync(DIR, { recursive: true });
  const box = await page.locator('#game canvas').boundingBox();
  if (!box) throw new Error('no #game canvas box');
  const png = await page.screenshot({ path: `${DIR}/chip.png`, clip: box });
  await info.attach('chip', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
