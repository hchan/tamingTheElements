import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { waitForArena } from './support/wait';

// Life-bar ghost segment (QA r39): a hit drops the bar at once and a pale segment lingers, then drains. Shots to $SHOT_DIR when set.
const shotDir = process.env['SHOT_DIR'];
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

async function hitFoe(page: Page, two: boolean, beforeHit: () => Promise<void>): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  if (two) {
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
    await page.getByLabel('AI race').selectOption('fiara');
  }
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(260)');
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  const ids = await page.evaluate<number[]>(`(() => { const c = window.__TTE__.arena.characters(); return [c.find((x) => x.team === 0).id, c.find((x) => x.team === 1).id]; })()`);
  const foeHp = (): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(ids[1])}).hp`);
  await frames(page);
  await beforeHit();
  let landed = false;
  for (const gap of [160, 120, 90, 70, 55]) {
    await page.evaluate(`window.__TTE__.arena.place(${String(ids[0])}, 500, 300, 0); window.__TTE__.arena.place(${String(ids[1])}, ${String(500 + gap)}, 300, 0); window.__TTE__.arena.step(1)`);
    const start = await foeHp();
    for (const cmd of [32, 16]) {
      for (let i = 0; i < 30 && !landed; i++) {
        await page.evaluate(`window.__TTE__.arena.step(1, [${String(cmd)}, 0])`);
        landed = (await foeHp()) < start;
      }
      if (landed) break;
    }
    if (landed) break;
  }
  expect(landed).toBe(true);
  await frames(page);
}

/** Pixels in the foe's life bar band (logical x 700-1160, y 10-30 of the 1280-wide HUD) that are bright ghost yellow, not the dull bar fill. */
async function ghostPixels(page: Page, region = { x: 700, y: 10, w: 460, h: 20 }): Promise<number> {
  const box = await page.locator('#game canvas').boundingBox();
  if (!box) throw new Error('no canvas');
  const k = box.width / 1280;
  const png = await page.screenshot({ clip: { x: box.x + region.x * k, y: box.y + region.y * k, width: region.w * k, height: region.h * k } });
  return page.evaluate<number>(
    `new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.width; c.height = im.height;
        const g = c.getContext('2d');
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 215 && d[i + 1] > 170 && d[i + 2] < 150) n++;
        resolve(n);
      };
      im.src = 'data:image/png;base64,${png.toString('base64')}';
    })`,
  );
}

test('diag', async ({ page }) => {
  await hitFoe(page, false, async () => {});
  for (let k = 0; k < 6; k++) {
    const a = Date.now();
    const box = await page.locator('#game canvas').boundingBox();
    const b = Date.now();
    const png = await page.screenshot({ clip: { x: box!.x + 700, y: box!.y + 10, width: 460, height: 20 } });
    const c = Date.now();
    const full = await page.screenshot();
    const d = Date.now();
    const cv = await page.evaluate(`(() => { const t = performance.now(); const c = document.querySelector('#game canvas'); return [c.width, c.height, window.devicePixelRatio, performance.now() - t]; })()`);
    console.log('DIAG', k, 'box', b - a, 'clipshot', c - b, 'fullshot', d - c, png.length, full.length, JSON.stringify(cv));
  }
});
