import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Real-sim proof of the bench support markers: NO `__TTE__.benchSupport` injection. A 2v2 Arcade match is stepped with the
// partner chords (Cmd.down held, then Cmd.elemental = heal / Cmd.cleanse = cleanse) and the sim's own events reach the chips
// through the Arena feed. Cmd bits are the stable input format (down 2, cleanse 512, elemental 1024, swap2 256).
const INTRO = 91;
const DOWN = 2;
const CLEANSE = 512;
const ELEMENTAL = 1024;
const SWAP2 = 256;
const SHOT_DIR = process.env['SHOT_DIR'];

async function start(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await waitFor(page, 'the bench label hook', 'typeof window.__TTE__.benchSupportLabelSlots === "function"');
}

const slots = (page: Page): Promise<Record<string, string>> => page.evaluate('window.__TTE__.benchSupportLabelSlots()');
const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
/** Holds down for two ticks (the chord reads the previous command), then presses `bit` with down. */
const chord = (page: Page, bit: number, extra = 0): Promise<unknown> =>
  page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(2, [${String(DOWN)}, 0]); a.step(1, [${String(DOWN | bit | extra)}, 0]); })()`);

test('sim-driven heal and cleanse show on the benched partner chip, and a same-tick swap keeps the resolved slot', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  expect(await slots(page), 'no markers before any support cast').toEqual({});

  // Heal: wound the benched partner (id 1), then the heal chord.
  await page.evaluate('window.__TTE__.arena.setHp(1, 20)');
  await chord(page, ELEMENTAL);
  await page.evaluate('window.__TTE__.arena.step(6)');
  await frames(page);
  const heal = await slots(page);
  expect(Object.keys(heal).length, `a heal number is shown: ${JSON.stringify(heal)}`).toBeGreaterThan(0);
  expect(Object.keys(heal).every((k) => k.startsWith('0.0.')), `heal marker only on team 0 bench slot 0: ${JSON.stringify(heal)}`).toBe(true);
  expect(Number(Object.values(heal)[0]), 'heal number is the HP healed').toBeGreaterThan(0);

  // Cleanse + entry boost with a same-tick swap: the partner was benched when it landed, so the chip stays team 0 slot 0.
  // 500 ticks: the heal spent the round's one orb, and the partner cleanse needs a whole orb again.
  await page.evaluate('window.__TTE__.arena.step(500)');
  await chord(page, CLEANSE, SWAP2);
  await page.evaluate('window.__TTE__.arena.step(6)');
  await frames(page);
  const after = await slots(page);
  expect(Object.keys(after).length, `cleanse/boost labels are shown: ${JSON.stringify(after)}`).toBeGreaterThan(0);
  expect(Object.keys(after).every((k) => k.startsWith('0.0.')), `markers only on team 0 bench slot 0: ${JSON.stringify(after)}`).toBe(true);
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  const shot = await page.locator('#game canvas').screenshot(SHOT_DIR ? { path: join(SHOT_DIR, 'bench-support-real-sim.png') } : {});
  expect(shot.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
