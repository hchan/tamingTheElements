import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { waitFor } from './support/wait';

// archon-board-layer slice E: one keyboard round trip on `?ff=boardDemo` (ideas/done/board-move-to-fight-e2e.md).
// Seed 1 (computed offline from src/core/board): Fiara (0,0) steps to (0,2), Sindarosa (0,8) steps to (0,5), then Fiara
// attacks Sindarosa on (0,5). The cursor starts on the Nexus (4,4).
// A direction counts only while the key is HELD across a frame (taps shorter than a frame are ignored by the scene), and a
// key held past REPEAT_MS (250 ms) steps again, so each step is: down, two frames, up, two frames.
// Shots go to .scratch/board-demo/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/board-demo';
const raf2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

async function hold(page: Page, keys: string[]): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await page.evaluate(raf2);
  for (const k of keys) await page.keyboard.up(k);
  await page.evaluate(raf2);
}

async function walk(page: Page, keys: string[], n: number): Promise<void> {
  for (let i = 0; i < n; i++) await hold(page, keys);
}

async function line(page: Page): Promise<string> {
  return (await page.locator('#liveRegion').textContent()) ?? '';
}

test('board: move a piece into a contest, the result card shows, a key returns to the grid', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?manual=1&seed=1&ff=boardDemo'); // not START: its seed=7 would clash with the seed the plan assumes
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await waitFor(page, 'the Board test hook', 'window.__TTE__?.board !== undefined');
  await page.evaluate('window.__TTE__.settled()');
  const live = page.locator('#liveRegion');

  // Side 0: cursor (4,4) to Fiara (0,0), select, two squares down, confirm.
  await walk(page, ['ArrowLeft', 'ArrowUp'], 4);
  await hold(page, ['Space']);
  await expect(live, 'Fiara is selected').toContainText('Fiara selected', { timeout: 5000 });
  await walk(page, ['ArrowDown'], 2);
  await hold(page, ['Space']);
  await expect(live, 'Fiara stepped').toContainText('Fiara moves to', { timeout: 5000 });

  // Side 1: cursor (0,2) to Sindarosa (0,8), select, three squares up, confirm.
  await walk(page, ['ArrowDown'], 6);
  await hold(page, ['Space']);
  await expect(live, 'Sindarosa is selected').toContainText('Sindarosa selected', { timeout: 5000 });
  await walk(page, ['ArrowUp'], 3);
  await hold(page, ['Space']);
  await expect(live, 'Sindarosa stepped').toContainText('Sindarosa moves to', { timeout: 5000 });

  // Side 0 again: cursor (0,5) back to Fiara (0,2), select, three squares down onto Sindarosa, confirm: the contest.
  await walk(page, ['ArrowUp'], 3);
  await hold(page, ['Space']);
  await expect(live, 'Fiara is selected again').toContainText('Fiara selected', { timeout: 5000 });
  await walk(page, ['ArrowDown'], 3);
  await hold(page, ['Space']);
  await expect(live, 'the contest starts').toContainText('Fiara attacks Sindarosa', { timeout: 5000 });
  // The 400 ms split flash covers the board from the contest start: shoot at once (best effort, the fight may block frames).
  mkdirSync('.scratch', { recursive: true });
  await canvas.screenshot({ path: '.scratch/board-split-flash.png' });

  // The fight runs headless and the card is drawn. A contest that does not end the run announces the same "X attacks Y" line
  // again (the announcer drops that repeat), so the line cannot tell the fight resolved: wait on the card itself.
  await waitFor(page, 'the fight resolves and the result card shows', 'window.__TTE__?.board?.cardShown() === true');
  const result = await line(page);
  expect(result).toMatch(/Fiara|Sindarosa/);
  await page.evaluate(raf2);
  mkdirSync(DIR, { recursive: true });
  const card = await canvas.screenshot({ path: `${DIR}/board-move-to-fight-card.png` });
  await info.attach('board-move-to-fight-card', { body: card, contentType: 'image/png' });

  // The card stays at least 300 ms, then any key returns to the grid.
  await page.evaluate('window.__cardAt = performance.now()');
  await waitFor(page, 'the result card has been up 450 ms', 'performance.now() - window.__cardAt >= 450');
  await hold(page, ['Space']);
  await page.evaluate(raf2);
  const grid = await canvas.screenshot({ path: `${DIR}/board-move-to-fight-grid.png` });
  await info.attach('board-move-to-fight-grid', { body: grid, contentType: 'image/png' });
  expect(grid.equals(card), 'the grid replaced the card').toBe(false);

  // Back on the grid the cursor answers again.
  const before = await line(page);
  await hold(page, ['ArrowDown']);
  await expect.poll(() => line(page), { timeout: 5000, message: 'the cursor moves after the card' }).not.toBe(before);
  await page.evaluate('window.__TTE__.settled()');
  expect(errors).toEqual([]);
});
