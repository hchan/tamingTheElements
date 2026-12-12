import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';
import { waitFor } from './support/wait';

// Power points enabled in `?ff=boardDemo` (ideas/brainstorm/archon-power-points.md): the held readout shows. Shot goes to
// .scratch/board-power-points/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/board-power-points';

test('board demo shows the power points held readout', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${START}&ff=boardDemo&seed=1`);
  const canvas = page.locator('#game canvas');
  await canvas.waitFor();
  await waitFor(page, 'the held readout', "window.__TTE__?.board?.heldText().startsWith('Power points held:') === true");
  expect(await page.evaluate('window.__TTE__.board.heldText()')).toMatch(/^Power points held: \d+ - \d+ of \d+$/);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  mkdirSync(DIR, { recursive: true });
  const png = await canvas.screenshot({ path: `${DIR}/board-power-points.png` });
  await info.attach('board-power-points', { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
