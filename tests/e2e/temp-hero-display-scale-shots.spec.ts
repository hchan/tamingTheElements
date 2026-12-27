import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { ids, open1v1, settleCamera, setup, step } from './support/facing-shots';
import { frames } from './support/wait';

// TEMPORARY (hero-display-scale-ignored-1227): fight pictures and the drawn rectangles; removed after the fix is checked.
const DIR = '.scratch/dscale-shots';
const FIGHTS = [['wispera', 'ouroth'], ['zephra', 'wispera']] as const;

test.describe('hero display scale shots', () => {
  test.setTimeout(240_000);

  for (const [p1, p2] of FIGHTS) {
    test(`${p1} vs ${p2}`, async ({ page }) => {
      const errors = collectErrors(page);
      mkdirSync(DIR, { recursive: true });
      await page.setViewportSize({ width: 1280, height: 720 });
      await open1v1(page, p1, p2);
      const me = await ids(page, 0);
      const them = await ids(page, 1);
      const loaded = (): Promise<string[]> => page.evaluate('window.__TTE__.arena.sheets().then((s) => s ? s.loaded : [])');
      await expect.poll(async () => { await step(page, 1); return (await loaded()).length; }, { timeout: 60_000 }).toBeGreaterThanOrEqual(2);
      for (const [name, meX, foeX] of [['mid', 260, 640], ['wall', 0, 420]] as const) {
        await setup(page, me, them, meX, foeX);
        await settleCamera(page);
        await setup(page, me, them, meX, foeX);
        await frames(page);
        const probe = await page.evaluate<unknown>(`Promise.resolve(window.__TTE__.arena.sheets()).then((s) => ({
          sim: window.__TTE__.arena.characters().map((c) => ({ id: c.id, x: c.x, y: c.y, w: c.w, h: c.h })),
          drawn: s.characters.map((d) => ({ id: d.id, texture: d.texture, left: d.boxL, right: d.boxR, width: Math.round((d.boxR - d.boxL) * 10) / 10, height: Math.round(d.bodyHeight * 10) / 10 })),
        }))`);
        console.log(`DSCALE ${p1}-vs-${p2} ${name} ${JSON.stringify(probe)}`);
        await page.screenshot({ path: `${DIR}/${p1}-vs-${p2}-${name}.png` });
      }
      expect(errors).toEqual([]);
    });
  }
});
