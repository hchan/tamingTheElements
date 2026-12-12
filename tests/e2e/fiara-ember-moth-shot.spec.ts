import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Fiara's fluttering Fire Bomb (Ember Flutter) drawn by the Ember Moth painter (idea fiara-ember-moth-followups, item 2):
// one real-game shot with the bomb in flight toward the foe. Shot to SHOT_DIR when set, else the test output dir.
const TRAP = 1 << 6;
const frames = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

test('Fiara Ember Flutter: the planted Fire Bomb flutters toward the foe as a moth', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/?manual=1&seed=7&hero=fiara&foe=brazgor');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(260)');
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
  const me = chars.find((c) => c.team === 0);
  const foe = chars.find((c) => c.team === 1);
  await page.evaluate(`window.__TTE__.arena.place(${String(me?.id)}, 300, 300, 0); window.__TTE__.arena.place(${String(foe?.id)}, 760, 300, 4); window.__TTE__.arena.step(1)`);
  await page.evaluate(`window.__TTE__.arena.step(2, [${String(TRAP)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(40, [0, 0])');
  await page.evaluate(frames);
  const traps = await page.evaluate<readonly { kind: number; x: number }[] | undefined>('window.__TTE__.arena.traps()');
  expect(traps?.length, 'the bomb is in flight').toBe(1);
  const out = process.env['SHOT_DIR'];
  const shot = await page.locator('#game canvas').screenshot({ path: out ? `${out}/fiara-ember-moth.png` : info.outputPath('fiara-ember-moth.png') });
  expect(shot.length).toBeGreaterThan(2000);
  // A second frame a few ticks later (a different flap phase), stepped through the arena hook, no timers.
  await page.evaluate('window.__TTE__.arena.step(6, [0, 0])');
  await page.evaluate(frames);
  const shot2 = await page.locator('#game canvas').screenshot({ path: out ? `${out}/fiara-ember-moth-b.png` : info.outputPath('fiara-ember-moth-b.png') });
  expect(shot2.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
