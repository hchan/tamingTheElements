import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Nykra (water) against the Void boss: the Arena's first-frame floor element must be 'void' so floor-rim.ts lights Nykra's
// lavender rim (fix 2605dee6e, void-rim-nykra-floor). Control: against a non-void foe the floor is Nykra's stage, no rim.
// State assertion first (arena.floorElement()), then a 1280x720 screenshot under .scratch/ (or SHOT_DIR on the PC).
test.use({ viewport: { width: 1280, height: 720 } });
const SHOT_DIR = process.env['SHOT_DIR'] ?? '.scratch/nykra-void-rim';

const start = async (page: import('@playwright/test').Page, foe: string): Promise<void> => {
  await page.goto(`/?ff=arenaDemo,arcade,roster24&manual=1&seed=7&p1=nykra&foe=${foe}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
};

test('Nykra on the Void floor gets the void floor element and rim', async ({ page }) => {
  const errors = collectErrors(page);
  await start(page, 'eternal-void');
  expect(await page.evaluate('window.__TTE__.arena.floorElement()')).toBe('void');
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/nykra-void-rim.png` });
  expect(errors).toEqual([]);
});

test('Nykra against a non-void foe keeps its own stage floor (no void rim)', async ({ page }) => {
  await start(page, 'curomo');
  expect(await page.evaluate('window.__TTE__.arena.floorElement()')).not.toBe('void');
});
