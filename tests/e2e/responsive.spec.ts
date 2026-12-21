import { expect, test } from '@playwright/test';
import { START, leaveBattle, newGameToGarrison, startBattle } from './parity/helpers';
import {
  RECT,
  SMOKE_VIEWPORTS,
  canvasFitsCase,
  expectCanvasFits,
  menuHelpGarrisonBattleCase,
  type Rect,
} from './support/responsive-viewports';

// P1 runs the two @smoke widths; the other widths live in responsive-wide.spec.ts (P2, e2e-30min-t4-demote-p1-shots-1220).
// The step 'battle: action bar clicks map through the scaling, chrome stays visible' is in support/responsive-viewports.ts.
for (const vp of SMOKE_VIEWPORTS) {
  test.describe(`viewport ${vp.name}`, () => {
    test.use({
      viewport: { width: vp.w, height: vp.h },
      deviceScaleFactor: vp.dsf,
    });

    // @smoke at the smallest (800x600) and the reference (1280x720) desktop viewports, replacing the retired phone smoke tests.
    // docs/PARITY.md U05 cites it; its resolver wants the title on one line with the call: test('canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash')
    test(
      'canvas fits with 16:9, crisp backing store, no scrollbars, same sim hash',
      { tag: '@smoke' },
      async ({ page }) => {
        await canvasFitsCase(page, vp);
      },
    );

    test('menu, help, garrison and battle fit the viewport', async ({ page }) => {
      await menuHelpGarrisonBattleCase(page, vp);
    });
  });
}

test('a window resize mid-battle keeps the match state and leaks no listeners', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(START);
  await newGameToGarrison(page);
  await startBattle(page, 'enterPracticeContainer');
  await page.evaluate(`window.__TTE__.arena.step(30)`);
  const hash = await page.evaluate<number>(`window.__TTE__.arena.hash()`);
  const tick = await page.evaluate<number>(`window.__TTE__.arena.tick`);
  const before = await expectCanvasFits(page);
  for (const [w, h] of [
    [700, 500],
    [1500, 600],
    [900, 900],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await expect
      .poll(async () => (await page.evaluate<Rect>(RECT)).w, {
        message: 'canvas width changes after the resize',
      })
      .not.toBe(before.w);
    await expect
      .poll(
        async () => {
          const r = await page.evaluate<Rect>(RECT);
          // Phaser re-fits and re-centres on its next scale refresh after the resize.
          return (
            r.x + r.w <= w + 0.5 &&
            r.y + r.h <= h + 0.5 &&
            Math.abs(r.x + r.w / 2 - w / 2) <= 1 &&
            Math.abs(r.y + r.h / 2 - h / 2) <= 1
          );
        },
        { message: 'canvas re-fits and re-centres in the resized viewport' },
      )
      .toBe(true);
    await expectCanvasFits(page);
    expect(await page.evaluate<number>(`window.__TTE__.arena.hash()`)).toBe(hash);
    expect(await page.evaluate<number>(`window.__TTE__.arena.tick`)).toBe(tick);
  }
  await leaveBattle(page);
  expect(await page.evaluate<number>(`window.__TTE__.listeners()`)).toBe(0);
});
