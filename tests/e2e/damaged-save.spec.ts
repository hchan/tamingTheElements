import { expect, test } from '@playwright/test';
import { collectErrors, fixture, goToHash, SAVE_KEY, seedViaGameMaster, waitForReady } from './parity/helpers';

// Long gate (no tag): an edge case. A save nothing can read is said, can be replaced from Settings, and the new one is kept
// (idea damaged-save-in-browser-1228). Page code is a string: no DOM lib here.

/** A live record that is not a save, in the database and its mirror, with no backup left. */
const DAMAGE = `new Promise((resolve, reject) => {
  const open = indexedDB.open('tte');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction(['saves', 'backups'], 'readwrite');
    tx.objectStore('saves').put('{cut off', 'main');
    tx.objectStore('backups').clear();
    localStorage.setItem(${JSON.stringify(SAVE_KEY)}, '{cut off');
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => reject(tx.error);
  };
})`;

test('an unreadable save is said, can be replaced from Settings, and the new one is kept', async ({ page }, info) => {
  const errors = collectErrors(page);
  const shot = (name: string): Promise<Buffer> => page.screenshot({ path: info.outputPath(`${name}.png`) });
  const reload = async (): Promise<void> => {
    await page.goto('about:blank');
    await page.goto('/?seed=7');
    await waitForReady(page);
  };
  await page.setViewportSize({ width: 1280, height: 720 });
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await page.evaluate(DAMAGE);
  await reload();

  const banner = page.locator('#storeNotice');
  await expect(banner).toContainText('Your save could not be read');
  await shot('1-menu');
  await goToHash(page, '#settings');
  await expect(page.getByRole('alert')).toHaveText('Could not load your save. It is damaged.');
  await shot('2-settings');
  await page.getByRole('button', { name: 'Start a new save' }).click();
  await shot('3-confirm');
  await page.locator('#askAction').click();
  await expect(page.getByText('New save started.')).toBeVisible();
  await expect(banner).toBeHidden();
  await shot('4-started');

  await reload();
  await goToHash(page, '#settings');
  await expect(page.locator('.settingsForm')).toBeVisible();
  await expect(banner).toBeHidden();
  expect(errors).toEqual([]);
});
