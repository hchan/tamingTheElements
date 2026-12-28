// TEMPORARY (changed-texts-fit-1228): pictures the two small fixes. Removed in the next commit.
import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';
import { waitFor } from './support/wait';

test('stage buttons and the Snag label', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#tour`);
  await page.locator('#tourPick .heroTile').first().waitFor();
  await page.getByLabel('Hero 1 (lead)').selectOption('treenoc');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.locator('#tourStart').click();
  await waitFor(page, 'stage card dressed', `!!document.querySelector('#tourStage.tsGrim') && [...document.querySelectorAll('link[rel=stylesheet]')].every((l) => l.sheet)`);
  await page.locator('#tourFight').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('stage.png'), fullPage: true, animations: 'disabled' });
  const [f, m] = await page.evaluate<[number, number]>(`['#tourFight', '#tourFight + a.menuButton'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; })`);
  await page.goto('about:blank');
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.locator('.heroDetails > summary.heroDetailsTitle').first().click();
  await page.locator('.heroPanel').first().screenshot({ path: info.outputPath('hero.png'), animations: 'disabled' });
  expect(Math.abs(f - m)).toBeLessThan(4);
});
