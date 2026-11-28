import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// Luminance on the World Tour (archon-luminance-tour-view). Long gate: visual, two page loads. Screenshots are attached to the report.
const KEY = 'tte.tour.v1';

for (const [stage, hint] of [
  [0, 'Dawn: the air hour'],
  [6, 'Midnight: the water hour'],
] as const) {
  test(`tour stage ${String(stage + 1)} card shows its hour and tint`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${START}&ff=arcade#main`);
    const run = { v: 1, seed: 5, hero: ['fiara', 'rokcore', 'curomo'], stage, continues: 3, status: 'playing' };
    await page.evaluate(`localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(run))})`);
    await page.goto(`${START}&ff=arcade#tour`);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.locator('#tourStage [data-fact="hour"] .tourFactValue')).toHaveText(hint);
    await expect(page.locator('#tourStage')).toHaveAttribute('data-hour', /.+/);
    await expect(page.locator('#tourStage')).not.toHaveCSS('box-shadow', 'none');
    await testInfo.attach(`stage-${String(stage + 1)}`, { body: await page.screenshot(), contentType: 'image/png' });
  });
}
