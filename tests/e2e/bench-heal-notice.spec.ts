import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Real-game proof of the bench-heal refusal line (src/game/hud/bench-heal-notice.ts, wired in swap-feedback.ts noteAction).
// A 2v2 with a support partner: the partner starts at its restCap, so Down + Element is refused with a text line.
// Manual stepping only (`manual=1` starts the arena paused); never a wall-clock wait. SHOT_DIR (default .scratch) gets a PNG.
const INTRO = 91;
const FULL_LINE = 'Partner already at full rest health';
const SHOT_DIR = process.env['SHOT_DIR'] ?? '.scratch';

const run = (page: Page, expr: string): Promise<unknown> => page.evaluate(expr);
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const notice = (page: Page): Promise<string> => page.evaluate<string>(`window.__TTE__.arena.swapNotice()`);

async function fight2v2(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('2');
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await run(page, `window.__TTE__.arena.step(${String(INTRO)})`);
}

test('Down + Element with the partner already at full rest health says why nothing happened', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await fight2v2(page);
  expect(await notice(page)).toBe('');
  await page.keyboard.down('ArrowDown');
  await run(page, `window.__TTE__.arena.stepLive(2)`); // the chord reads the previous command, so Down is held first
  await page.keyboard.down('KeyV');
  await run(page, `window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('KeyV');
  await page.keyboard.up('ArrowDown');
  await frames(page);
  expect(await notice(page)).toBe(FULL_LINE);
  mkdirSync(SHOT_DIR, { recursive: true });
  const shot = await page.locator('#game canvas').screenshot({ path: join(SHOT_DIR, 'bench-heal-notice.png') });
  await testInfo.attach('bench-heal-notice', { body: shot, contentType: 'image/png' });
  expect(shot.length).toBeGreaterThan(2000);
  expect(errors).toEqual([]);
});
