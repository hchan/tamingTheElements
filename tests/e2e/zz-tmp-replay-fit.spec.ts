// TEMPORARY (replay-bar-hides-arena-1229): pictures of the Replay Viewer and the Ghost row; delete after looking.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

test.describe.configure({ retries: 0 });

const load = (name: string): unknown => JSON.parse(readFileSync(new URL(`../fixtures/replays/${name}.replay.json`, import.meta.url).pathname, 'utf8'));
const NAMES = ['arcade-tag3', 'arcade-tag', 'arcade-weather', 'arcade-traps', 'arcade-1v1'];

async function seed(page: Page): Promise<void> {
  const rows = NAMES.map((n, i) => ({ savedAt: Date.UTC(2026, 11, 20 + i, 12), replay: load(n) }));
  await page.evaluate(`new Promise((resolve, reject) => {
    const open = indexedDB.open('tte-replays', 1);
    open.onupgradeneeded = () => { open.result.createObjectStore('replays', { autoIncrement: true }); };
    open.onerror = () => { reject(new Error('open failed')); };
    open.onsuccess = () => {
      const tx = open.result.transaction('replays', 'readwrite');
      for (const r of ${JSON.stringify(rows)}) tx.objectStore('replays').add(r);
      tx.oncomplete = () => { resolve(true); };
      tx.onerror = () => { reject(new Error('add failed')); };
    };
  })`);
}

const boxes = `(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
  return JSON.stringify({ canvas: r('#game canvas'), bar: r('.replayBar'), inputs: [...document.querySelectorAll('#inputDisplay:not([hidden]) .inputCol')].map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }), win: [innerWidth, innerHeight], scroll: document.documentElement.scrollHeight });
})()`;

test('pictures: replay viewer fit and ghost row', async ({ page }) => {
  test.setTimeout(240_000);
  const dir = process.env['SHOT_DIR'] ?? '.scratch/shots';
  const shot = async (name: string): Promise<void> => {
    await page.waitForTimeout(900);
    const measured = await page.evaluate<string>(boxes);
    console.log(name, measured);
    await page.screenshot({ path: `${dir}/${name}.png` });
    // The arena ends where the bar starts (not checked for the empty screen, the scrolled page or Training).
    if (/^(play|back|inputs)/.test(name)) {
      const m = JSON.parse(measured) as { canvas: number[]; bar: number[] };
      expect.soft(m.canvas[3], `${name}: canvas bottom against bar top`).toBeLessThanOrEqual((m.bar[1] as number) + 1);
    }
  };
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await seed(page);
  await page.goto('/#replay');
  await expect(page.locator('.replayRecent button')).toHaveCount(5);
  await shot('before-open-1280');
  // Newest first: #1 is the 1v1, #5 the 3v3.
  await page.locator('.replayRecent button').first().click();
  await waitFor(page, 'replay arena scene is up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replay2x').click();
  await waitFor(page, 'the fight to be under way', `window.__TTE__.arena.tick >= 500`);
  await page.locator('#replayPause').click();
  await shot('play-1280');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await shot('play-1920');
  await page.setViewportSize({ width: 1280, height: 720 });
  await shot('back-to-1280');
  await page.locator('#replayInputs').click();
  await shot('inputs-off-1280');
  await page.locator('#replayInputs').click();
  await shot('inputs-on-again-1280');
  await page.mouse.wheel(0, 2000);
  await shot('scrolled-1280');
  await page.mouse.wheel(0, -2000);
  await page.locator('.replayRecent button').nth(4).click();
  await waitFor(page, 'the 3v3 replay is up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 60 && window.__TTE__.arena.tick < 400`);
  await shot('play-3v3-1280');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await shot('play-3v3-1920');
  await page.setViewportSize({ width: 1280, height: 720 });
  await shot('back-3v3-1280');

  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.locator('li[data-route="training"] a').click();
  await waitForRoute(page, '#training');
  const ghost = page.locator('[data-row=ghost]');
  await expect(ghost).toHaveText('Ghost: Off', { timeout: 15_000 });
  await ghost.click();
  await waitFor(page, 'training runs', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  await shot('ghost-newest-1280');
  for (let i = 0; i < 8; i++) await ghost.click();
  await expect(ghost).toContainText('Replay 5 of 5');
  await waitFor(page, 'training runs again', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  await shot('ghost-3v3-1280');
});
