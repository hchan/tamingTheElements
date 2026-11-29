import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// MENU-B: the Versus hero panel stays hidden until the player picks a hero, so the screen has one primary action.
for (const [width, height] of [[1280, 720], [800, 600]] as const) {
  test(`Versus hero panel is hidden until a pick at ${String(width)}x${String(height)}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto(`${START}&ff=arcade#arcade`);
    const tiles = page.locator('#arcadePick .heroGrid .heroTile');
    const panel = page.locator('#arcadePick .heroPanel');
    await expect(tiles.first()).toBeVisible();
    await expect(panel).toBeHidden();
    const shots = process.env['VS_SHOTS'];
    const shot = (name: string): string => (shots ? `${shots}/${name}-${String(width)}x${String(height)}.png` : info.outputPath(`${name}.png`));
    await page.screenshot({ path: shot('panel-before-pick') });
    await tiles.nth(1).click();
    await expect(panel).toBeVisible();
    await page.screenshot({ path: shot('panel-after-pick') });
  });
}
