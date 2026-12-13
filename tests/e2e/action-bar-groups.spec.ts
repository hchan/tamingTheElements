import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Grouped action bar prototype (docs/design/action-bar-kits.md): `?ff=barGroups` re-lays the same boxes into HERO / COMMON / TEAM with
// the same keys; every box stays inside the canvas at 1280x720 (other sizes: bar-groups.test.ts). Screenshots go to /<name> for a human look when SHOT_DIR is set.

const SHOT_DIR = process.env['SHOT_DIR']; // optional human-look screenshots; none taken otherwise
const SHOTS = SHOT_DIR ? join(SHOT_DIR, 'bar-groups') : undefined;

async function start(page: Page, ff: string): Promise<void> {
  await page.goto(`${START}&ff=${ff}#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(100)`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
}

{
  const [w, h] = [1280, 720] as const; // the 800x450 variant is pinned by src/game/hud/bar-groups.test.ts (logical bounds at every size factor)
  test(`grouped bar at ${String(w)}x${String(h)}: labelled groups, boxes inside the canvas`, async ({ page }) => {
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await start(page, 'arcade,barGroups');
    const rects = await page.evaluate<{ x: number; y: number; size: number }[]>(`window.__TTE__.arena.actionBarScreen()`);
    expect(rects.length).toBeGreaterThanOrEqual(8);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `grouped-${String(w)}x${String(h)}.png`) });
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(-1);
      expect(r.x + r.size).toBeLessThanOrEqual(1281);
      expect(r.y + r.size).toBeLessThanOrEqual(721);
    }
    await start(page, 'arcade');
    if (SHOTS) await page.screenshot({ path: join(SHOTS, `flat-${String(w)}x${String(h)}.png`) });
    expect(errors).toEqual([]);
  });
}
