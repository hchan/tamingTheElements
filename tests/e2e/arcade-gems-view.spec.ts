import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Element gems mounted in the real Arcade arena (ideas/brainstorm/element-gems-g4.md): the gem view draws the untaken gems of
// the round. manual=1 holds the sim; the shot goes to .scratch/gems-view/ (or $SHOT_DIR) and is attached. Long gate (visual).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/gems-view';
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

test('untaken element gems are drawn in the arcade arena', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate(FRAMES);
  await page.evaluate(FRAMES);
  const s = await page.evaluate<{ gems: readonly { x: number; y: number }[] } | undefined>('window.__TTE__.arena.gems()');
  expect(s?.gems.length ?? 0).toBeGreaterThan(0);
  mkdirSync(DIR, { recursive: true });
  const box = await page.locator('#game canvas').boundingBox();
  if (!box) throw new Error('no #game canvas box');
  const png = await page.screenshot({ path: `${DIR}/gems.png`, clip: box });
  await info.attach('gems', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
