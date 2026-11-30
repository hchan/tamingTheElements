import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Nykra (water) against the Void boss: the Arena's first-frame floor element must be 'void' so floor-rim.ts lights Nykra's
// lavender rim (fix 2605dee6e, void-rim-nykra-floor). The rim is the character view's halo (tint 0xe6d2ff, alpha 0.6), read through
// arena.halos(). Wispera (a GLOW_SPRITES hero) keeps its plain pale halo on the same floor. Control: against a non-void foe the floor
// is Nykra's stage and Nykra has no halo. Shots at 1280x720 under .scratch/ (or SHOT_DIR on the PC).
test.use({ viewport: { width: 1280, height: 720 } });
const SHOT_DIR = process.env['SHOT_DIR'] ?? '.scratch/nykra-void-rim';

type Halo = { sprite: string; visible: boolean; tint: number; alpha: number };
const start = async (page: import('@playwright/test').Page, hero: string, foe: string): Promise<void> => {
  await page.goto(`/?ff=arenaDemo,arcade,roster24&manual=1&seed=7&p1=${hero}&foe=${foe}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
};
const halos = (page: import('@playwright/test').Page): Promise<Halo[]> => page.evaluate<Halo[]>('window.__TTE__.arena.halos()');

test('Nykra on the Void floor gets the void floor element and the lavender rim', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await start(page, 'nykra', 'eternal-void');
  expect(await page.evaluate('window.__TTE__.arena.floorElement()')).toBe('void');
  const nykra = (await halos(page)).find((h) => h.sprite === 'nykra');
  expect(nykra).toMatchObject({ visible: true, tint: 0xe6d2ff, alpha: 0.6 });
  mkdirSync(SHOT_DIR, { recursive: true });
  await testInfo.attach('nykra-void-rim', { body: await page.screenshot({ path: `${SHOT_DIR}/nykra-void-rim.png` }), contentType: 'image/png' });
  expect(errors).toEqual([]);
});

test('Wispera on the Void floor keeps its glow halo (no floor rim tint)', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await start(page, 'wispera', 'eternal-void');
  expect(await page.evaluate('window.__TTE__.arena.floorElement()')).toBe('void');
  const wisp = (await halos(page)).find((h) => h.sprite === 'wispera');
  expect(wisp?.visible).toBe(true);
  expect(wisp?.tint).not.toBe(0xe6d2ff);
  mkdirSync(SHOT_DIR, { recursive: true });
  await testInfo.attach('wispera-void-halo', { body: await page.screenshot({ path: `${SHOT_DIR}/wispera-void-halo.png` }), contentType: 'image/png' });
  expect(errors).toEqual([]);
});

test('Nykra against a non-void foe keeps its own stage floor (no void rim)', async ({ page }) => {
  await start(page, 'nykra', 'curomo');
  expect(await page.evaluate('window.__TTE__.arena.floorElement()')).not.toBe('void');
  const nykra = (await halos(page)).find((h) => h.sprite === 'nykra');
  expect(nykra?.visible ?? false).toBe(false);
});
