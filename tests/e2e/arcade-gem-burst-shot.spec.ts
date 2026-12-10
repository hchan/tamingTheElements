import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// The pickup burst of an element gem (ideas/brainstorm/element-gems-g4.md): the active hero stands on an untaken gem of
// its stage element, so the sim takes it (gemTaken) and the gem view plays the burst (24 ticks, 8 stepped). The shot of the
// arena goes to .scratch/gem-burst/ (or $SHOT_DIR) and is attached. manual=1 holds the sim. Long gate (visual).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/gem-burst';
const FRAMES = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

test('a gem pickup plays its burst mid-animation', async ({ page }, info) => {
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
  const s0 = s?.gems.length ?? 0;
  const gem = s?.gems[0];
  if (!gem) throw new Error('no untaken gem');
  await page.evaluate(`window.__TTE__.arena.place(0, ${String(gem.x)}, ${String(gem.y)}, 0)`);
  await page.evaluate('window.__TTE__.arena.step(8, [0, 0])');
  await page.evaluate(FRAMES);
  await page.evaluate(FRAMES);
  const after = await page.evaluate<{ gems: readonly { x: number; y: number }[]; bursts: number } | undefined>('window.__TTE__.arena.gems()');
  expect(after?.gems.length ?? 0, 'the gem was taken').toBeLessThan(s0);
  expect(after?.bursts ?? 0, 'a burst is live').toBeGreaterThan(0);
  mkdirSync(DIR, { recursive: true });
  const box = await page.locator('#game canvas').boundingBox();
  if (!box) throw new Error('no #game canvas box');
  const png = await page.screenshot({ path: `${DIR}/burst.png`, clip: box });
  await info.attach('burst', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
