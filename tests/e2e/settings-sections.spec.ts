import { expect, test } from '@playwright/test';
import { collectErrors, goToHash, START } from './parity/helpers';

const shotDir = process.env['SHOT_DIR'];

// Section grouping and default-open state are covered by src/ui/screens/settings-sections.dom.test.ts.
test('Settings page stays short and Save/Back stay reachable', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(START);
  await goToHash(page, '#settings');
  const height = await page.evaluate<number>(`document.documentElement.scrollHeight`);
  expect(height).toBeLessThan(2000);
  if (shotDir) await page.screenshot({ path: `${shotDir}/settings-1280.png` });
  // Save and Back are sticky at the top: still on screen after scrolling to the bottom.
  await page.evaluate(`window.scrollTo(0, document.documentElement.scrollHeight)`);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Back' })).toBeInViewport();
  expect(errors).toEqual([]);
});
