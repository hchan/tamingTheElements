import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitFor } from './support/wait';

// world-tour-stage-screen-fits-viewport-1220: the whole stage screen (header, briefing, map, stage-card row with labels) fits a desktop
// viewport with no page scroll. Shots are saved when SHOT_DIR is set. Long gate: layout, 4 viewports.
const SIZES = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 1900, height: 995 },
];

for (const { width, height } of SIZES) {
  test(`tour stage screen fits ${String(width)}x${String(height)} without page scroll`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto(`${START}&ff=arcade#tour`);
    await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
    await page.getByLabel('Hero 2').selectOption('rokcore');
    await page.getByLabel('Hero 3').selectOption('curomo');
    await page.getByRole('button', { name: 'Start tour' }).click();
    await expect(page.getByRole('heading', { name: 'Stage 1 of 9' })).toBeVisible();
    await expect(page.locator('#tourPins li').last()).toBeVisible();
    await expect(page.locator('#tourStage .tsRoster .tsFace').first()).toBeVisible();
    // The layout comes from two stylesheets the stage chunk links at run time (tour-select.ts). A face has a size once tour-select.css is in, so
    // the waits above can pass before tour-stage-fit.css has arrived, and the page still scrolls then.
    await waitFor(page, 'tour stage stylesheets loaded', `['tourSelectCss', 'tourStageFitCss'].every((id) => !!document.getElementById(id)?.sheet)`);
    const dir = process.env['SHOT_DIR'];
    if (dir) {
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: `${dir}/${process.env['SHOT_TAG'] ?? 'stage'}-${String(width)}x${String(height)}.png` });
      await page.screenshot({ path: `${dir}/${process.env['SHOT_TAG'] ?? 'stage'}-full-${String(width)}x${String(height)}.png`, fullPage: true });
    }
    const m = await page.evaluate<{ sh: number; ih: number; last: number }>(`(() => {
      const li = [...document.querySelectorAll('#tourPins li')].pop();
      const se = document.scrollingElement;
      return { sh: se.scrollHeight, ih: innerHeight, last: li.getBoundingClientRect().bottom };
    })()`);
    expect(m.sh, `scrollHeight ${String(m.sh)} vs innerHeight ${String(m.ih)}`).toBeLessThanOrEqual(m.ih);
    expect(m.last, 'last stage card bottom').toBeLessThanOrEqual(m.ih);
    expect(errors).toEqual([]);
  });
}
