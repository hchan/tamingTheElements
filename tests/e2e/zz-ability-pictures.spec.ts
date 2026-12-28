import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

test.use({ viewport: { width: 1280, height: 720 } });
for (const hero of ['ishimi', 'pax']) {
  test(`ability pictures of ${hero}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    const panel = page.locator('.heroPanel').first();
    await expect(panel.locator('.heroName')).toHaveText(new RegExp(hero, 'i'));
    await panel.locator('.heroDetails > summary.heroDetailsTitle').click();
    const icons = panel.locator('.heroAbilities .heroAbilityIcon img');
    await expect(icons).toHaveCount(2);
    await expect.poll(() => icons.evaluateAll((n) => (n as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
    mkdirSync('.scratch/shots', { recursive: true });
    await panel.locator('.heroAbilities').screenshot({ path: `.scratch/shots/abilities-${hero}.png` });
    await panel.screenshot({ path: `.scratch/shots/panel-${hero}.png` });
    expect(errors).toEqual([]);
  });
}
