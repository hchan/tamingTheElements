// TEMPORARY picture spec (idea earth-floor-patches-hard-to-see-1227); removed again after the pictures are taken.
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

const WEATHER = 1 << 14;
const OUT = process.env.SHOT_DIR ?? '.scratch/earth-shots';

test.use({ viewport: { width: 1280, height: 720 } });

async function shoot(page: Page, name: string): Promise<void> {
  await frames(page);
  expect((await page.locator('#game canvas').screenshot({ path: `${OUT}/${name}.png` })).length).toBeGreaterThan(2000);
}

async function run(page: Page, name: string, hero: string, stage: number, old: boolean, warn: boolean): Promise<void> {
  const errors = collectErrors(page);
  if (old) await page.addInitScript('window.__OLD_SCREE__ = true');
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(hero);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await frames(page);
  const t = await page.evaluate<{ stage: number; rects: readonly number[] }>('window.__TTE__.arena.terrain()');
  expect(t.stage).toBe(stage);
  console.log(`${name} rects ${JSON.stringify(t.rects)}`);
  // Both fighters low and far to the sides, so the camera shows the whole arena and no patch or gem is covered.
  await page.evaluate('(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 260, 640, 0); a.place(foe.id, 1680, 640, 4); })()');
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await shoot(page, `${name}-open`);
  // The hero standing on the first patch, so the fighter can be judged against it.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me] = a.characters(); a.place(me.id, ${String((t.rects[0] ?? 0) + (t.rects[2] ?? 0) / 2)}, ${String((t.rects[1] ?? 0) + (t.rects[3] ?? 0) / 2)}, 0); })()`);
  await page.evaluate('window.__TTE__.arena.step(30, [0, 0])');
  await shoot(page, `${name}-on-patch`);
  if (warn) {
    // The rockfall warning (first one warns 400 ticks into the fight).
    await page.evaluate('window.__TTE__.arena.step(200, [0, 0])');
    let kind = 0;
    for (let i = 0; i < 30 && kind !== stage; i++) {
      await frames(page);
      const m = (await page.evaluate<readonly { kind: number; phase: string }[] | undefined>('window.__TTE__.arena.hazard()'))?.[0];
      if (m?.kind === stage && m.phase === 'warn') kind = m.kind;
      else await page.evaluate('window.__TTE__.arena.step(25, [0, 0])');
    }
    expect(kind).toBe(stage);
    await page.evaluate('window.__TTE__.arena.step(50, [0, 0])');
    await shoot(page, `${name}-warn`);
  }
  expect(errors).toEqual([]);
}

test('earth before', async ({ page }) => {
  test.setTimeout(400_000);
  await run(page, 'earth-before', 'rokcore', 3, true, true);
});

test('earth after', async ({ page }) => {
  test.setTimeout(400_000);
  await run(page, 'earth-after', 'rokcore', 3, false, true);
});

test('fire', async ({ page }) => {
  test.setTimeout(400_000);
  await run(page, 'fire', 'sindarosa', 1, false, false);
});

test.describe('high contrast', () => {
  test.use({ contrast: 'more' });
  test('earth after high contrast', async ({ page }) => {
    test.setTimeout(400_000);
    await run(page, 'earth-after-hc', 'rokcore', 3, false, false);
  });
});
