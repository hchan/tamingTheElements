import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// TEMPORARY walk (versus-after-the-fight-1229): screenshots only, deleted before the final commit.
const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }];
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots';

async function look(page: Page, name: string): Promise<void> {
  const w = page.viewportSize()?.width ?? 0;
  await page.screenshot({ path: `${DIR}/${String(w)}-${name}.png` });
  const info = await page.evaluate<string>(`(() => {
    const t = (document.querySelector('#menu') ?? document.body).innerText.replace(/\\n+/g, ' | ').slice(0, 900);
    return location.hash + ' sh=' + document.documentElement.scrollHeight + ' sw=' + document.documentElement.scrollWidth + ' focus=' + (document.activeElement?.id || document.activeElement?.tagName) + ' :: ' + t;
  })()`);
  console.log(`LOOK ${String(w)}-${name} ${info}`);
}
const settled = (page: Page): Promise<void> => waitFor(page, 'teardown settled', 'window.__TTE__.settled()');
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena?.step(${String(n)})`);

async function toEnd(page: Page, name: string): Promise<void> {
  await waitForArena(page);
  await step(page, 100);
  await look(page, `${name}-fight`);
  for (let i = 0; i < 80; i++) {
    if (await page.locator('#arcadeResults').count()) break;
    await step(page, 600);
  }
  await expect(page.locator('#arcadeResults')).toBeVisible();
  await settled(page);
  await page.waitForTimeout(1500);
  await look(page, `${name}-results`);
}

async function giveUp(page: Page, id: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.locator(`#${id}`).click();
  await look(page, `pause-${id}`);
  await page.locator(`#${id}`).click();
}

for (const size of SIZES) {
  test(`walk results ${String(size.width)}`, async ({ page }) => {
    test.setTimeout(420_000);
    page.setDefaultTimeout(12_000);
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await page.goto('/?manual=1');
    await page.getByRole('button', { name: /^Versus/ }).click();
    await page.locator('#arcadePick').waitFor();
    await look(page, 'a1-picker');
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('radio', { name: '3v3 tag team' }).click();
    await page.getByRole('radio', { name: 'Hard', exact: true }).click();
    await page.getByRole('radio', { name: 'Foe up' }).click();
    await page.getByLabel('Arena').selectOption('water');
    await look(page, 'a2-picker-set');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await toEnd(page, 'a3-3v3');
    await page.locator('#arcadeRematch').click();
    await toEnd(page, 'a4-3v3-rematch');
    await page.locator('#arcadeChange').click();
    await page.locator('#arcadePick').waitFor();
    await settled(page);
    await look(page, 'a5-change');
    expect(errors).toEqual([]);
  });

  test(`walk two players ${String(size.width)}`, async ({ page }) => {
    test.setTimeout(420_000);
    page.setDefaultTimeout(12_000);
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await page.goto('/?manual=1');
    await page.getByRole('button', { name: /^Versus/ }).click();
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByRole('radio', { name: 'Two players, same screen' }).click();
    await page.getByRole('radio', { name: '1v1' }).click();
    await page.locator('#arcadeEnemy').selectOption('fiara');
    await look(page, 'a6-two-picker');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await step(page, 100);
    await look(page, 'a7-two-fight');
    await giveUp(page, 'pauseGiveUp');
    await step(page, 200);
    await expect(page.locator('#arcadeResults')).toBeVisible();
    await settled(page);
    await page.waitForTimeout(1500);
    await look(page, 'a8-two-results');
    await page.locator('#arcadeRematch').click();
    await toEnd(page, 'a9-two-rematch');
    await page.locator('#arcadeChange').click();
    await page.locator('#arcadePick').waitFor();
    await look(page, 'b1-two-change');
    await page.getByRole('radio', { name: 'Computer', exact: true }).click();
    await look(page, 'b2-back-to-computer');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await toEnd(page, 'b3-again');
    await page.locator('#arcadeResults a.menuButton').click();
    await settled(page);
    await look(page, 'b4-main');
    await page.getByRole('button', { name: /^Versus/ }).click();
    await page.locator('#arcadePick').waitFor();
    await look(page, 'b5-versus-again');
    expect(errors).toEqual([]);
  });

  test(`walk replays ${String(size.width)}`, async ({ page }, testInfo) => {
    test.setTimeout(420_000);
    page.setDefaultTimeout(12_000);
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await page.goto('/?manual=1');
    await page.getByRole('button', { name: /^Settings/ }).click();
    await page.locator('#settingsAdvanced > summary').click();
    await page.locator('#recordPlaytests').check();
    await page.locator('#recordPlaytests').scrollIntoViewIfNeeded();
    await look(page, 'c1-settings');
    await page.goto('/?manual=1#main');
    await page.getByRole('button', { name: /^Versus/ }).click();
    await page.getByLabel('Your race').selectOption('rokcore');
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('radio', { name: '2v2 tag team' }).click();
    await page.getByRole('button', { name: 'Fight!' }).click();
    await toEnd(page, 'c2-first');
    const save = async (): Promise<string> => {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#downloadReplay').click()]);
      const file = testInfo.outputPath(dl.suggestedFilename());
      await dl.saveAs(file);
      console.log(`DOWNLOAD ${dl.suggestedFilename()}`);
      return file;
    };
    const first = await save();
    await page.locator('#arcadeRematch').click();
    await toEnd(page, 'c3-second');
    const second = await save();
    const head = (f: string): string => JSON.stringify((JSON.parse(readFileSync(f, 'utf8')) as { header: unknown }).header).slice(0, 700);
    console.log(`HEAD1 ${head(first)}`);
    console.log(`HEAD2 ${head(second)}`);
    await page.locator('#arcadeResults a.menuButton').click();
    await settled(page);
    await page.getByRole('button', { name: /^Settings/ }).click();
    await page.locator('#settingsAdvanced > summary').click().catch(() => undefined);
    if (!(await page.getByRole('link', { name: 'Replay viewer' }).isVisible())) await page.locator('#settingsAdvanced > summary').click();
    await page.getByRole('link', { name: 'Replay viewer' }).click();
    await page.locator('#replayViewer').waitFor();
    await expect(page.getByRole('button', { name: /^#1/ })).toBeVisible();
    await look(page, 'd1-viewer-empty');
    // Controls before anything is open.
    await page.locator('#replayPlay').click();
    await page.locator('#replayStep').click();
    await page.locator('#replayRestart').click();
    await page.locator('#replayCopyText').click();
    await look(page, 'd2-viewer-controls-empty');
    await page.getByRole('button', { name: /^#1/ }).click();
    await waitFor(page, 'replay arena', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena && window.__TTE__.arena.viewsReady()`);
    await page.locator('#replayPause').click();
    await step(page, 200);
    await page.waitForTimeout(500);
    await look(page, 'd3-paused');
    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await look(page, 'd4-scrolled');
    await page.evaluate('window.scrollTo(0, 0)');
    const tick = (): Promise<number> => page.evaluate<number>('window.__TTE__.state().tick');
    const t0 = await tick();
    await page.locator('#replayStep').click();
    console.log(`STEP ${String(t0)} -> ${String(await tick())}`);
    await look(page, 'd5-stepped');
    await page.locator('#replayHalf').click();
    await page.locator('#replayPlay').click();
    await page.waitForTimeout(1000);
    await look(page, 'd6-half');
    await page.locator('#replay2x').click();
    await page.waitForTimeout(1000);
    await look(page, 'd7-2x');
    await step(page, 30_000);
    await page.waitForTimeout(1500);
    await look(page, 'd8-finished');
    console.log(`END ${String(await tick())}`);
    await page.locator('#replayPlay').click();
    await page.locator('#replayStep').click();
    await look(page, 'd9-after-end-play');
    await page.locator('#replayRestart').click();
    await page.waitForTimeout(2500);
    await look(page, 'e1-restarted');
    await page.getByRole('button', { name: /^#2/ }).click();
    await page.waitForTimeout(2500);
    await look(page, 'e2-second-open');
    // Older game version: a downloaded file and pasted text.
    const old = JSON.parse(readFileSync(first, 'utf8')) as { header: { simVersion: number } };
    old.header.simVersion -= 3;
    const oldFile = testInfo.outputPath('old.replay.json');
    writeFileSync(oldFile, JSON.stringify(old));
    await page.locator('#replayFile').setInputFiles(oldFile);
    await page.waitForTimeout(1500);
    await look(page, 'e3-old-file');
    await page.locator('#replayPaste').fill(JSON.stringify(old));
    await page.locator('#replayLoadText').click();
    await page.waitForTimeout(1000);
    await look(page, 'e4-old-paste');
    await page.getByRole('link', { name: 'Back' }).click();
    await settled(page);
    await look(page, 'e5-back');
    // Every stored replay becomes an older one.
    await page.evaluate(`new Promise((resolve, reject) => {
      const r = indexedDB.open('tte-replays');
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const tx = r.result.transaction('replays', 'readwrite');
        const q = tx.objectStore('replays').openCursor();
        q.onsuccess = () => { const c = q.result; if (!c) return; const v = c.value; v.replay.header.simVersion -= 3; c.update(v); c.continue(); };
        tx.oncomplete = () => resolve(1);
      };
    })`);
    await page.goto('/?manual=1#replay');
    await expect(page.getByRole('button', { name: /^#1/ })).toBeVisible();
    await look(page, 'e6-old-list');
    await page.getByRole('button', { name: /^#1/ }).click();
    await page.waitForTimeout(1000);
    await look(page, 'e7-old-open');
    await page.keyboard.press('Escape');
    await settled(page);
    await look(page, 'e8-escape');
    expect(errors).toEqual([]);
  });
}
