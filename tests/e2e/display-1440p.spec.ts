import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Long-gate (no @smoke tag), headless via the router: the game at 2560x1440 (Display Size Smallest and Largest) and 1920x1080
// renders the backing store at the 1440p cap (1x DPR) or 1080p, keeps the canvas inside the window and the menu un-clipped.
// Screenshots go to .scratch/display-1440p for a human look.

const SHOTS = join(process.env['SHOT_DIR'] ?? join(process.cwd(), '.scratch'), 'display-1440p'); // SHOT_DIR: the router copies it back from the PC
// Display Size Smallest (1) and Largest (1.6) as the settings screen applies them (`applyUiScale`): --canvas-fraction = scale / 1.6, min 0.625.
const SIZES = [['smallest', 0.625], ['largest', 1]] as const;

async function setFraction(page: Page, fraction: number): Promise<void> {
  await page.evaluate(`document.documentElement.style.setProperty('--canvas-fraction', '${String(fraction)}')`);
}

async function menuIsInside(page: Page): Promise<void> {
  const over = await page.evaluate<{ sw: number; iw: number }>(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
  expect(over.sw).toBeLessThanOrEqual(over.iw);
}

const CASES = [
  { w: 2560, h: 1440, backing: [2560, 1440], sizes: SIZES },
  { w: 1920, h: 1080, backing: [1920, 1080], sizes: [SIZES[1]] },
] as const;

for (const c of CASES) {
  for (const [name, fraction] of c.sizes) {
    test(`${String(c.w)}x${String(c.h)} display size ${name}: menu and match fit, backing ${String(c.backing[0])}x${String(c.backing[1])}`, async ({ page }) => {
      mkdirSync(SHOTS, { recursive: true });
      const errors = collectErrors(page);
      await page.setViewportSize({ width: c.w, height: c.h });
      await page.goto(`${START}#arcade`);
      await setFraction(page, fraction);
      await menuIsInside(page);
      await page.screenshot({ path: join(SHOTS, `menu-${String(c.w)}-${name}.png`) });
      await page.getByLabel('Your race').selectOption('fiara');
      await page.getByLabel('AI race').selectOption('sindarosa');
      await page.getByRole('button', { name: 'Fight!' }).click();
      await waitForArena(page);
      await page.evaluate(`window.__TTE__.arena.step(100)`);
      await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      const m = await page.evaluate<{ bw: number; bh: number; x: number; y: number; w: number; h: number; iw: number; ih: number }>(`(() => {
        const cv = document.querySelector('canvas');
        const r = cv?.getBoundingClientRect();
        return { bw: cv?.width ?? 0, bh: cv?.height ?? 0, x: r?.left ?? -1, y: r?.top ?? -1, w: r?.width ?? 0, h: r?.height ?? 0, iw: window.innerWidth, ih: window.innerHeight };
      })()`);
      expect([m.bw, m.bh]).toEqual(c.backing);
      expect(m.x).toBeGreaterThanOrEqual(-1);
      expect(m.y).toBeGreaterThanOrEqual(-1);
      expect(m.x + m.w).toBeLessThanOrEqual(m.iw + 1);
      expect(m.y + m.h).toBeLessThanOrEqual(m.ih + 1);
      expect(m.w / m.h).toBeCloseTo(16 / 9, 1);
      expect(m.w).toBeLessThanOrEqual(c.w * fraction + 1);
      const rects = await page.evaluate<{ x: number; y: number; size: number }[]>(`window.__TTE__.arena.actionBarScreen()`);
      for (const r of rects) {
        expect(r.x).toBeGreaterThanOrEqual(-1);
        expect(r.x + r.size).toBeLessThanOrEqual(1281);
        expect(r.y + r.size).toBeLessThanOrEqual(721);
      }
      await page.screenshot({ path: join(SHOTS, `match-${String(c.w)}-${name}.png`) });
      expect(errors).toEqual([]);
    });
  }
}
