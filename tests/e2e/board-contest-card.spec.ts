import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// `__TTE__.board.contest` (ideas/brainstorm/archon-board-contest-test-hook.md): resolves one contest so the result card shows.
// Shot goes to .scratch/board-demo/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/board-demo';

test('board result card shows after a resolved contest', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${START}&ff=boardDemo&seed=1`);
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await page.waitForFunction('window.__TTE__?.board !== undefined');
  const started = await page.evaluate('window.__TTE__.board.contest(true, 37, 0)');
  expect(started).toBe(true);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  mkdirSync(DIR, { recursive: true });
  const png = await canvas.screenshot({ path: `${DIR}/board-result-card.png` });
  await info.attach('board-result-card', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
