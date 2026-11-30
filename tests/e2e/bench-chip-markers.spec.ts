import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { ARENA_READY, waitFor } from './support/wait';

// Real-game shot of the bench chips' support markers and number labels (heart = heal, arrow = boost, drop = cleanse), fed through
// the `__TTE__.benchSupport` test hook in a 2v2 at 1280x720. View only; the sim emits no support events yet.
const INTRO = 91;
// SHOT_DIR=<dir> saves bench-chips.png there (the e2e router fetches PC shots back into it).
const SHOT_DIR = process.env['SHOT_DIR'];

test('bench chips show heart, arrow and drop markers with number labels', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitFor(page, 'the arena', ARENA_READY);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await waitFor(page, 'the bench support hook', 'typeof window.__TTE__.benchSupport === "function"');
  await page.evaluate(
    `window.__TTE__.benchSupport([
      { tick: ${String(INTRO)}, team: 0, benchSlot: 0, effect: 'heal', value: 30 },
      { tick: ${String(INTRO)}, team: 0, benchSlot: 0, effect: 'boost', value: 15 },
      { tick: ${String(INTRO)}, team: 0, benchSlot: 0, effect: 'cleanse', value: 2 },
      { tick: ${String(INTRO)}, team: 1, benchSlot: 0, effect: 'heal', value: 20 },
    ])`,
  );
  await page.evaluate('window.__TTE__.arena.step(12)');
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const labels = await page.evaluate<string[]>('window.__TTE__.benchSupportLabels()');
  expect(labels, 'heart, arrow and drop number labels are visible').toEqual(expect.arrayContaining(['30', '+15%', '2']));
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  const shot = await page.locator('#game canvas').screenshot(SHOT_DIR ? { path: join(SHOT_DIR, 'bench-chips.png') } : {});
  expect(shot.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
