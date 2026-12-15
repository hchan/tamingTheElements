import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Long gate (visual, a few seconds, not @smoke): the opponent cooldown tray under the foe's meter in an Arcade match; the shot is attached to the report.
test('foe cooldown tray shot', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('kindrel');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(200)`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  await info.attach('foe-tray', { body: await page.screenshot(), contentType: 'image/png' });
  // The tray (FOE label plus ability chips, y about 60) must draw: count tray-coloured pixels in a band under the foe meter.
  const vw = page.viewportSize()?.width ?? 1280;
  const band = await page.screenshot({ clip: { x: 0, y: 52, width: vw, height: 16 } });
  const hits = await page.evaluate<number>(`(async () => {
    const bytes = Uint8Array.from(atob(${JSON.stringify(band.toString('base64'))}), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const cv = document.createElement('canvas');
    cv.width = bmp.width;
    cv.height = bmp.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    const cols = [[0x9a, 0x8f, 0xb0], [0x9f, 0xb8, 0x9a], [0xe0, 0xa0, 0x50]];
    let n = 0;
    for (let i = 0; i < d.length; i += 4)
      if (cols.some((c) => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 90)) n++;
    return n;
  })()`);
  expect(hits, 'foe tray pixels in the band under the foe meter').toBeGreaterThan(15);
  expect(errors).toEqual([]);
});
