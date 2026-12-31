import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Action-bar tooltips: hovering a box shows its one-line effect above it. Screenshots go to /<name> for a human look when SHOT_DIR is set.

const SHOT_DIR = process.env['SHOT_DIR']; // optional human-look screenshots; none taken otherwise
const SHOTS = SHOT_DIR ? join(SHOT_DIR, 'slot-tip') : undefined;

async function start(page: Page): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(100)`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
}

for (const [w, h] of [[1280, 720]] as const) {
  test(`hover tooltip at ${String(w)}x${String(h)}`, async ({ page }) => {
    test.slow(); // about 30 s alone; hit the 60 s limit in the long rest run (2026-12-31)
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await start(page);
    const rects = await page.evaluate<{ x: number; y: number; size: number }[]>(`window.__TTE__.arena.actionBarScreen()`);
    const canvas = await page.locator('canvas').first().boundingBox();
    if (!canvas) throw new Error('no canvas');
    const k = canvas.width / 1280;
    // First box (hero attack, canvas pointer), then a later box (DOM overlay) and the last one (right edge clamp).
    // The tip is a canvas Text (no DOM node), so prove it by pixels: the screen differs from a no-hover frame around the box.
    const frame = async (): Promise<Buffer> => {
      await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      return page.screenshot({ clip: { x: canvas.x, y: canvas.y, width: canvas.width, height: canvas.height } });
    };
    await page.mouse.move(canvas.x + 2, canvas.y + 2);
    const bare = await frame();
    for (const [name, i] of [['first', 0], ['mid', Math.floor(rects.length / 2)], ['last', rects.length - 1]] as const) {
      const r = rects[i];
      if (!r) continue;
      await page.mouse.move(canvas.x + (r.x + r.size / 2) * k, canvas.y + (r.y + r.size / 2) * k);
      await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      expect((await frame()).equals(bare), `no tooltip drawn after hovering the ${name} box`).toBe(false);
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `tip-${name}-${String(w)}x${String(h)}.png`) });
    }
    expect(errors).toEqual([]);
  });
}
