import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// THROWAWAY (deleted before the final commit): the same seeded fight twice per hero, first with the super-area layer pushed
// behind the backdrop (what main draws), then as built.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';
const SUPER = 1 << 13;

test.use({ serviceWorkers: 'block' });

test('super damage area, before and after', async ({ context }, info) => {
  test.setTimeout(300_000);
  mkdirSync(DIR, { recursive: true });
  for (const hero of ['fiara', 'cyclonius', 'rokcore', 'curomo']) {
    for (const pass of ['before', 'after']) {
      const page = await context.newPage();
      const errors = collectErrors(page);
      let swaps = 0;
      if (pass === 'before') {
        await page.route('**/defence-view-*.js', async (route) => {
          const response = await route.fetch();
          const body = (await response.text()).replace('=-.15,', () => { swaps++; return '=-99,'; });
          await route.fulfill({ response, body });
        });
      }
      await page.goto(`${START}&ff=arcade#arcade`);
      await page.getByLabel('Your race').selectOption(hero);
      await page.getByLabel('AI race').selectOption('pax');
      await page.getByRole('button', { name: 'Fight!' }).click();
      await waitForArena(page);
      await page.evaluate(`(() => { const a = window.__TTE__.arena; a.step(91, [0, 0]); const [me, foe] = a.characters(); a.place(me.id, 400, 360, 0); a.place(foe.id, 950, 360, 4); a.setMeter(0, 3000); })()`);
      await page.evaluate(`window.__TTE__.arena.step(1, [${String(SUPER)}, 0])`);
      await page.evaluate('window.__TTE__.arena.step(30, [0, 0])');
      await frames(page);
      const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/super-area-${hero}-${pass}.png` });
      await info.attach(`${hero}-${pass}`, { body: png, contentType: 'image/png' });
      if (pass === 'before') expect(swaps, 'the layer was pushed behind the backdrop').toBe(1);
      expect(errors).toEqual([]);
      await page.close();
    }
  }
});
