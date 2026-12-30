import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { waitForArena } from './support/wait';

const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';

test('temporary: Player 2 readout at 1024x768', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Team').selectOption('3');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.waitForTimeout(6000);
  const resume = page.getByRole('button', { name: 'Resume' });
  for (let i = 0; i < 3 && !(await resume.isVisible()); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }
  await resume.click();
  await expect(resume).toBeHidden();
  await page.waitForTimeout(700);
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/p2-1024.png` });
});
