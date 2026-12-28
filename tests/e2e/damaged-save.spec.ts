import { writeFileSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors, fixture, goToHash, killEnemy, SAVE_KEY, seedViaGameMaster, waitForReady, waitForRoute } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// Exploration of damaged saves in a real browser (ideas damaged-save-in-browser-1228). Page code is a string: no DOM lib here.

/** Writes `change` (page-side function of the stored record) over the live record and the mirror. */
async function damage(page: Page, change: string, dropBackups: boolean): Promise<void> {
  await page.evaluate(`new Promise((resolve, reject) => {
    const open = indexedDB.open('tte');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['saves', 'backups'], 'readwrite');
      const get = tx.objectStore('saves').get('main');
      get.onsuccess = () => {
        const next = (${change})(get.result);
        tx.objectStore('saves').put(next, 'main');
        localStorage.setItem(${JSON.stringify(SAVE_KEY)}, typeof next === 'string' ? next : JSON.stringify(next));
        if (${String(dropBackups)}) tx.objectStore('backups').clear();
      };
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => reject(tx.error);
    };
  })`);
}

async function reload(page: Page, url = '/?seed=7'): Promise<void> {
  await page.goto('about:blank');
  await page.goto(url);
  await waitForReady(page);
}

async function look(page: Page, info: TestInfo, name: string): Promise<void> {
  await page.waitForTimeout(700);
  await frames(page);
  await page.screenshot({ path: info.outputPath(`${name}.png`) });
  writeFileSync(info.outputPath(`${name}.txt`), await page.evaluate<string>('document.body.innerText'));
}

const stored = (page: Page): Promise<string> =>
  page.evaluate<string>(`new Promise((resolve) => { const o = indexedDB.open('tte'); o.onsuccess = () => { const db = o.result;
    const tx = db.transaction(['saves','backups','meta']); const a = tx.objectStore('saves').get('main'); const b = tx.objectStore('backups').count(); const c = tx.objectStore('meta').getAllKeys();
    tx.oncomplete = () => { db.close(); resolve(JSON.stringify({ main: a.result, backups: b.result, meta: c.result })); }; }; })`);

const note = (info: TestInfo, name: string, text: string): void => {
  writeFileSync(info.outputPath(`${name}.json`), text);
};

async function walkMenu(page: Page, info: TestInfo, tag: string): Promise<void> {
  for (const [hash, name] of [
    ['#play', 'tour'],
    ['#versus', 'versus'],
    ['#online', 'online'],
    ['#settings', 'settings'],
    ['#help', 'help'],
  ] as const) {
    await goToHash(page, '#main');
    await goToHash(page, hash);
    await look(page, info, `${tag}-${name}`);
  }
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
});

test('one bad field', async ({ page }, info) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await damage(page, '(s) => ({ ...s, displaySettings: 9999 })', false);
  await reload(page);
  await look(page, info, '1a-menu');
  note(info, '1a', await stored(page));

  await seedViaGameMaster(page, fixture('v0-ch3'));
  await damage(page, "(s) => ({ ...s, garrison: [{ ...s.garrison[0], characterName: 'Bogus' }, ...s.garrison.slice(1)] })", true);
  await reload(page);
  await look(page, info, '1b-menu');
  note(info, '1b', await stored(page));
  note(info, '1-errors', JSON.stringify(errors));
});

for (const [tag, change] of [
  ['2a', "() => ({ schemaVersion: 2, chapter: 'x', garrison: 'x' })"],
  ['2b', "() => '{cut off'"],
] as const) {
  test(`unreadable save ${tag}`, async ({ page }, info) => {
    const errors = collectErrors(page);
    await seedViaGameMaster(page, fixture('v0-ch3'));
    await damage(page, change, true);
    await reload(page);
    await look(page, info, `${tag}-menu`);
    await walkMenu(page, info, tag);
    await goToHash(page, '#main');
    await goToHash(page, '#settings');
    await look(page, info, `${tag}-settings2`);
    note(info, `${tag}`, await stored(page));
    note(info, `${tag}-errors`, JSON.stringify(errors));
  });
}

test('empty garrison', async ({ page }, info) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-ch3'));
  await damage(page, "(s) => ({ ...s, garrison: s.garrison.map((g) => ({ ...g, characterName: 'Bogus' })) })", true);
  await reload(page);
  await look(page, info, '3-menu');
  await walkMenu(page, info, '3');
  for (const [hash, name] of [['#garrison', 'garrison'], ['#currentObjectives', 'objectives'], ['#character', 'character']] as const) {
    await goToHash(page, '#main');
    await goToHash(page, hash);
    await look(page, info, `3-${name}`);
  }
  await reload(page, '/?seed=7&manual=1&ff=arcade#arcade');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await look(page, info, '3-versus-fight');
  note(info, '3', await stored(page));
  note(info, '3-errors', JSON.stringify(errors));
});

test('failed save then retry after Back', async ({ page }, info) => {
  const errors = collectErrors(page);
  await seedViaGameMaster(page, fixture('v0-ch2'));
  await reload(page);
  await goToHash(page, '#garrison');
  await page.locator('#garrisonTable .garrisonRow').first().click();
  await page.locator('#enterBattlegroundContainer').click();
  await waitForArena(page);
  note(info, '4-before', await stored(page));
  // Every write to the save database fails, as with a full disk.
  await page.evaluate(`(() => { window.__realAdd = IDBObjectStore.prototype.add; IDBObjectStore.prototype.add = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }; })()`);
  await killEnemy(page);
  await waitForRoute(page, '#victory');
  await look(page, info, '4-failed');
  await page.locator('#retrySave').click();
  await look(page, info, '4-retry-still-failing');
  await page.getByRole('link', { name: 'Main Menu' }).click();
  await waitForRoute(page, '#main');
  await page.evaluate(`IDBObjectStore.prototype.add = window.__realAdd`);
  await page.goBack();
  await waitForRoute(page, '#victory');
  await look(page, info, '4-back');
  await page.locator('#retrySave').click();
  await expect(page.locator('#retrySave')).toHaveCount(0);
  await look(page, info, '4-saved');
  await reload(page);
  note(info, '4-after', await stored(page));
  await goToHash(page, '#garrison');
  await look(page, info, '4-reloaded-garrison');
  note(info, '4-errors', JSON.stringify(errors));
});
