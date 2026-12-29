import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// Real-sim proof of the bench support markers: NO `__TTE__.benchSupport` injection. A 2v2 Arcade match is stepped with the
// partner chords (Cmd.down held, then Cmd.elemental = heal / Cmd.cleanse = cleanse) and tags (Cmd.swap1, the only tag in
// 2v2), and the sim's own events reach the chips through the Arena feed. Cmd bits are the stable input format (down 2,
// swap1 128, cleanse 512, elemental 1024). A support chord and a tag are never taken on one tick (the cast keeps the hero
// busy), so the same-tick case is a tag on the tick of a heal pulse: 75 ticks after the cast, and every 75 after that.
const INTRO = 91;
const DOWN = 2;
const SWAP1 = 128;
const CLEANSE = 512;
const ELEMENTAL = 1024;
const PULSE = 75;
/** Ticks stepped after a chord before its number is read. */
const SEEN = 6;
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

const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
/** The numbers on the bench chips as drawn now, keyed `team.slot.row`. */
const slots = async (page: Page): Promise<Record<string, string>> => {
  await frames(page);
  return page.evaluate('window.__TTE__.benchSupportLabelSlots()');
};
/** The id of team 0's fighter on stage (Sindarosa starts as 0, Pax as 1). */
const onStage = (page: Page): Promise<number> => page.evaluate('window.__TTE__.arena.characters().find((c) => c.team === 0).id');
const step = (page: Page, ticks: number, cmd = 0): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(ticks)}, [${String(cmd)}, 0])`);
/** Holds down for two ticks (the chord reads the previous command), then presses `bit` with down. */
const chord = async (page: Page, bit: number): Promise<void> => {
  await step(page, 2, DOWN);
  await step(page, 1, DOWN | bit);
};

/** Some number is up, and only on the one bench chip of team 0. */
function onTheChip(labels: Record<string, string>, what: string): void {
  expect(Object.keys(labels).length, `${what} is shown: ${JSON.stringify(labels)}`).toBeGreaterThan(0);
  expect(Object.keys(labels).every((k) => k.startsWith('0.0.')), `${what} only on team 0 bench slot 0: ${JSON.stringify(labels)}`).toBe(true);
}

async function shoot(page: Page, name: string): Promise<void> {
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  const shot = await page.locator('#game canvas').screenshot(SHOT_DIR ? { path: join(SHOT_DIR, `${name}.png`) } : {});
  expect(shot.length).toBeGreaterThan(2000);
}

test('sim-driven heal and cleanse show on the benched partner chip, and a tag leaves no number on another hero', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page);
  expect(await slots(page), 'no markers before any support cast').toEqual({});
  expect(await onStage(page)).toBe(0);

  // Heal: wound the benched partner (id 1), then the heal chord.
  await page.evaluate('window.__TTE__.arena.setHp(1, 20)');
  await chord(page, ELEMENTAL);
  await step(page, SEEN);
  const heal = await slots(page);
  onTheChip(heal, 'the heal number');
  expect(Number(Object.values(heal)[0]), 'heal number is the HP healed').toBeGreaterThan(0);
  await shoot(page, 'bench-support-real-sim-heal');

  // The first later pulse shows its number; the next one falls on the tick of a tag, which brings the healed partner in.
  await step(page, PULSE - SEEN);
  onTheChip(await slots(page), 'the heal pulse number');
  await step(page, PULSE - 1);
  await step(page, 1, SWAP1);
  expect(await onStage(page), 'the partner came in').toBe(1);
  expect(await slots(page), 'the pulse of the hero now on stage is on no chip').toEqual({});

  // Cleanse from the new fighter: its number goes on the chip that now holds Sindarosa, and leaves when Sindarosa comes back.
  // 500 ticks: the heal spent the round's one orb, and the partner cleanse needs a whole orb again.
  await step(page, 500);
  await chord(page, CLEANSE);
  await step(page, SEEN);
  onTheChip(await slots(page), 'the cleanse or boost label');
  await shoot(page, 'bench-support-real-sim-cleanse');
  await step(page, 30); // the cast ends, the label is still up
  onTheChip(await slots(page), 'the label after the cast');
  await step(page, 1, SWAP1);
  expect(await onStage(page), 'Sindarosa came back').toBe(0);
  expect(await slots(page), 'the label left with its hero').toEqual({});
  expect(errors).toEqual([]);
});
