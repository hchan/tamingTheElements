import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Hotbar key order (hud-hotbar-key-order-1220): the Arcade bar's number-key labels ascend left to right. The label order itself is pinned by
// src/game/hud/action-bar-key-order.dom.test.ts; this spec takes real-game screenshots of the bar when SHOT_DIR is set (SHOT_TAG names before/after).

const SHOT_DIR = process.env['SHOT_DIR'];
const TAG = process.env['SHOT_TAG'] ?? 'shot';

async function fight(page: Page, team: '1' | '2'): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption(team);
  await page.getByLabel('Your race').selectOption('fiara');
  if (team === '2') await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(100)`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
}

for (const [w, h] of [[1280, 720], [1920, 1080]] as const) {
  for (const team of ['1', '2'] as const) {
    test(`hotbar at ${String(w)}x${String(h)} in ${team}v${team}`, async ({ page }) => {
      if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
      const errors = collectErrors(page);
      await page.setViewportSize({ width: w, height: h });
      await fight(page, team);
      const rects = await page.evaluate<{ x: number; y: number; size: number }[]>(`window.__TTE__.arena.actionBarScreen()`);
      expect(rects.length).toBeGreaterThanOrEqual(8);
      if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, `${TAG}-${String(w)}-${team}v${team}.png`) });
      expect(errors).toEqual([]);
    });
  }
}
