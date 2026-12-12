import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';

// The hero select panel lists the element's Trap (key 3) after the abilities.
test('the hero panel shows a Trap row on key 3', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('rokcore');
  const panel = page.locator('.heroPanel').first();
  await expect(panel.locator('.heroName')).toHaveText(/rokcore/i);
  await panel.locator('.heroDetails > summary.heroDetailsTitle').click();
  const row = panel.locator('.heroAbilities .heroTrap');
  await expect(row).toBeVisible();
  await expect(row.locator('.heroAbilityName b')).toHaveText(/^Trap: /);
  await expect(row.locator('.heroKey')).toHaveText('3');
  await page.evaluate(`window.__TTE__.settled()`);
  mkdirSync('.scratch/trap-row', { recursive: true });
  await panel.screenshot({ path: '.scratch/trap-row/hero-panel-trap.png' });
  expect(errors).toEqual([]);
});

// A hero with a live signature trap shows it on key 3 instead of the element trap.
test('the hero panel shows Fiara\'s Ember Flutter on key 3', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  const panel = page.locator('.heroPanel').first();
  await expect(panel.locator('.heroName')).toHaveText(/fiara/i);
  await panel.locator('.heroDetails > summary.heroDetailsTitle').click();
  const row = panel.locator('.heroAbilities .heroTrap');
  await expect(row.locator('.heroAbilityName b')).toHaveText('Trap: Ember Flutter');
  await expect(row.locator('.heroKey')).toHaveText('3');
  await page.evaluate(`window.__TTE__.settled()`);
  mkdirSync('.scratch/trap-row', { recursive: true });
  await panel.screenshot({ path: '.scratch/trap-row/hero-panel-fiara-trap.png' });
  expect(errors).toEqual([]);
});
