// TEMPORARY (idea hud-text-after-resize-1229): takes pictures, then is removed. Long gate (visual), never @smoke.
import { mkdirSync } from 'node:fs';
import { type Page } from '@playwright/test';
import { expect, test } from './support/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

const DIR = process.env['SHOT_DIR'] ?? '.scratch/hud-resize-shots';

test.use({
  viewport: { width: 640, height: 360 },
  launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
});
test.describe.configure({ retries: 0 });

interface T { text: string; px: number; x: number; y: number; w: number; h: number; ox: number; oy: number }

/** The top rows (above the fight), with their boxes in CSS px. */
async function topRows(page: Page): Promise<T[]> {
  const size = page.viewportSize() ?? { width: 1280, height: 720 };
  const texts = await page.evaluate<T[]>('window.__TTE__.arena.hudTextSizes()');
  return texts.filter((t) => t.y < (90 * size.width) / 1280);
}

function overlaps(texts: readonly T[]): string[] {
  const box = (t: T): number[] => [t.x - t.w * t.ox, t.x + t.w * (1 - t.ox), t.y - t.h * t.oy, t.y + t.h * (1 - t.oy)];
  return texts.flatMap((a, i) => texts.slice(i + 1).filter((b) => {
    const [l, r, u, d] = box(a) as [number, number, number, number];
    const [bl, br, bu, bd] = box(b) as [number, number, number, number];
    return l < br - 1 && bl < r - 1 && u < bd - 1 && bu < d - 1;
  }).map((b) => `"${a.text}" x "${b.text}"`));
}

async function picture(page: Page, name: string): Promise<T[]> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  await frames(page);
  await page.screenshot({ path: `${DIR}/${name}.png` });
  const rows = await topRows(page);
  console.log(`ROWS ${name} ${JSON.stringify(rows)}`);
  expect.soft(rows.some((t) => t.text.startsWith('FOE')), `${name}: the foe tray shows`).toBe(true);
  expect.soft(overlaps(rows), `${name}: rows do not overlap`).toEqual([]);
  return rows;
}

const sizes = (rows: readonly T[]): string[] => rows.map((t) => `${t.text.replace(/\d+/g, '#')} ${t.px.toFixed(1)}`).sort();

async function open(page: Page): Promise<void> {
  await page.goto('/?ff=arenaDemo,arcade&manual=1&hero=fiara&foe=pax');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(120, [0, 0])');
}

test('the HUD words follow a window resize', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await open(page);
  await picture(page, 'hud-start-640x360');
  await page.setViewportSize({ width: 1280, height: 720 });
  const resized = await picture(page, 'hud-640-to-1280x720');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await picture(page, 'hud-1280-to-1920x1080');
  await page.setViewportSize({ width: 640, height: 360 });
  await picture(page, 'hud-1920-to-640x360');
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  const fresh = await picture(page, 'hud-start-1280x720');
  expect.soft(sizes(resized), 'the sizes after a resize equal a fresh start').toEqual(sizes(fresh));
  expect(errors).toEqual([]);
});
