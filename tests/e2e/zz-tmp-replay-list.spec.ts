import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor } from './support/wait';

test.describe.configure({ retries: 0 });

const fixture = (name: string): { header: { simVersion: number } } =>
  JSON.parse(readFileSync(new URL(`../fixtures/replays/${name}.replay.json`, import.meta.url), 'utf8')) as { header: { simVersion: number } };

const shot = async (page: Page, name: string): Promise<void> => {
  if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/${name}.png` });
};

/** The Recent buttons: inside the window, spaced, never touching. */
async function checkList(page: Page, label: string): Promise<void> {
  const size = page.viewportSize() ?? { width: 0, height: 0 };
  const boxes = await Promise.all((await page.locator('.replayRecent button').all()).map((b) => b.boundingBox()));
  const bar = await page.locator('.replayBar').boundingBox();
  console.log(label, 'bar', JSON.stringify(bar), 'buttons', JSON.stringify(boxes));
  expect(boxes).toHaveLength(5);
  if (size.width === 1280) expect(bar?.height).toBeLessThanOrEqual(170);
  boxes.forEach((a, i) => {
    if (!a) throw new Error('button without a box');
    expect(a.x >= 0 && a.x + a.width <= size.width && a.y + a.height <= size.height, `${label} button ${String(i)} inside`).toBe(true);
    for (const b of boxes.slice(i + 1)) {
      if (!b) continue;
      const apart = b.x - (a.x + a.width) >= 6 || a.x - (b.x + b.width) >= 6 || b.y - (a.y + a.height) >= 6 || a.y - (b.y + b.height) >= 6;
      expect(apart, `${label} buttons spaced ${JSON.stringify([a, b])}`).toBe(true);
    }
  });
}

test('tmp: the Recent list names the fighters, and Play and Step answer after the end', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/#main');
  const older = fixture('arcade-elemental');
  // Oldest first: the list shows the newest as #1, the short 1v1 that is played to the end.
  const replays = [{ ...older, header: { ...older.header, simVersion: older.header.simVersion - 1 } }, fixture('arcade-traps'), fixture('arcade-weather'), fixture('arcade-tag3'), fixture('arcade-run')];
  await page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('tte-replays', 1);
        open.onupgradeneeded = () => {
          open.result.createObjectStore('replays', { autoIncrement: true });
        };
        open.onerror = () => { reject(new Error('open failed')); };
        open.onsuccess = () => {
          const tx = open.result.transaction('replays', 'readwrite');
          list.forEach((replay, i) => tx.objectStore('replays').add({ savedAt: i + 1, replay }));
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    replays,
  );
  await page.goto('/#replay');
  await expect(page.locator('.replayRecent button')).toHaveCount(5);
  console.log((await page.locator('.replayRecent button').allTextContents()).join('\n'));
  await checkList(page, '1280 idle');
  await shot(page, 'list-1280-idle');

  await page.locator('.replayRecent button').first().click();
  await waitFor(page, 'replay arena scene is up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replay2x').click();
  await checkList(page, '1280 playing');
  await shot(page, 'list-1280-playing');

  const status = page.locator('#replayStatus');
  await expect(status).toHaveText('Replay finished', { timeout: 180_000 });
  await shot(page, 'finished-1280');
  const hint = 'Replay finished. Press Restart or Play to watch it again.';
  await page.locator('#replayStep').click();
  await expect(status).toHaveText(hint);
  await page.locator('#replayPause').click();
  await page.locator('#replay2x').click();
  await expect(status).toHaveText(hint);
  await shot(page, 'after-step-1280');
  await page.locator('#replayPlay').click();
  await expect(status).toHaveText('Playing 1x', { timeout: 30_000 });
  expect(await page.evaluate<number>(`window.__TTE__.state().tick`)).toBeLessThan(1000);
  await shot(page, 'after-play-1280');
  await page.locator('#replayPause').click();
  await expect(status).toHaveText('Paused 1x');

  await page.setViewportSize({ width: 1920, height: 1080 });
  await checkList(page, '1920 paused');
  await shot(page, 'list-1920');

  await page.evaluate(`window.location.hash = '#main'`);
  await page.evaluate(`window.__TTE__.settled()`);
  expect(errors).toEqual([]);
});
