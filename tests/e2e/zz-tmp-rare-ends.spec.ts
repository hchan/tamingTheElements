import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary look (rare-match-ends-1229): time over, a draw and a refused download. Deleted after the run.
const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }];
const LIVE = `[document.getElementById('liveRegion'), document.getElementById('liveRegionAssertive')].map((n) => n ? n.textContent : '').join(' | ')`;

async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env['SHOT_DIR'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

async function twoPlayers(page: Page, size: { width: number; height: number }, team: string, heroes: Record<string, string>): Promise<void> {
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${START}&ff=arcade,record,fastAnnounce#arcade`);
  const all: Record<string, string> = { arcadeMode: 'local', arcadeSize: team, ...heroes };
  await page.evaluate(`(() => { for (const [id, v] of Object.entries(${JSON.stringify(all)})) { const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } })()`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
}

/** Steps with nobody pressing until a new round card or the results show; returns what they say. */
async function toNext(page: Page, seen: string): Promise<{ key: string; done: boolean; text: string }> {
  return page.evaluate<{ key: string; done: boolean; text: string }>(`(() => {
    const a = window.__TTE__.arena;
    for (let i = 0; i < 900; i++) {
      if (document.querySelector('#arcadeResults h1')) return { key: 'results', done: true, text: document.getElementById('arcadeResults').innerText };
      const r = a.rounds();
      const key = r.result.visible ? r.result.kicker + ' ' + r.result.title : '';
      if (key && key !== ${JSON.stringify(seen)}) return { key, done: false, text: JSON.stringify(r) };
      a.step(10);
    }
    return { key: 'stuck', done: true, text: JSON.stringify(a.rounds()) };
  })()`);
}

/** Player 1 walks in and attacks until Player 2's team has lost some life (or gives up after 15 s). */
async function hit(page: Page): Promise<void> {
  await page.evaluate(`(() => {
    const a = window.__TTE__.arena;
    a.step(100);
    const hp = () => a.characters().filter((c) => c.team === 1).reduce((s, c) => s + c.hp, 0);
    const start = hp();
    for (let i = 0; i < 750 && hp() > start - 20; i++) a.step(1, [i % 24 < 12 ? 8 | 16 : 8, 0]);
  })()`);
}

for (const size of SIZES) {
  const w = String(size.width);
  test(`tmp time over win and refused download at ${w}`, async ({ page }) => {
    test.setTimeout(100_000);
    const errors = collectErrors(page);
    await twoPlayers(page, size, '2', { arcadePlayer: 'fiara', arcadePartner: 'rokcore', arcadeEnemy: 'sindarosa', arcadeEnemyPartner: 'morblass' });
    let seen = '';
    for (let n = 0; n < 4; n++) {
      await hit(page);
      const next = await toNext(page, seen);
      console.log(`TMP ${w} win ${String(n)} ${next.text.replaceAll('\n', ' / ')} LIVE ${await page.evaluate<string>(LIVE)}`);
      seen = next.key;
      if (next.done) break;
      await shot(page, `timeover-card${String(n)}-${w}`);
    }
    await expect(page.locator('#arcadeResults h1')).toBeVisible();
    await page.waitForFunction('window.__TTE__.settled()');
    await shot(page, `timeover-results-${w}`);
    console.log(`TMP ${w} announced ${await page.evaluate<string>(LIVE)}`);
    expect(errors).toEqual([]);

    await page.evaluate(`window.__orig = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('refused'); };`);
    await page.locator('#downloadReplay').click();
    const status = page.locator('.matchEndDownloadStatus');
    await expect(status).toHaveText('Download failed. Try again.');
    await shot(page, `download-failed-${w}`);
    console.log(`TMP ${w} status ${JSON.stringify(await status.boundingBox())} scroll ${String(await page.evaluate<number>('document.documentElement.scrollHeight'))}`);
    await page.evaluate(`URL.createObjectURL = window.__orig`);
    const file = page.waitForEvent('download');
    await page.locator('#downloadReplay').click();
    console.log(`TMP ${w} retry file ${(await file).suggestedFilename()}`);
    await expect(status).toHaveText('');
  });

  test(`tmp draw at ${w}`, async ({ page }) => {
    test.setTimeout(100_000);
    const errors = collectErrors(page);
    await twoPlayers(page, size, '1', { arcadePlayer: 'fiara', arcadeEnemy: 'fiara' });
    let seen = '';
    for (let n = 0; n < 5; n++) {
      const next = await toNext(page, seen);
      console.log(`TMP ${w} draw ${String(n)} ${next.text.replaceAll('\n', ' / ')} LIVE ${await page.evaluate<string>(LIVE)}`);
      seen = next.key;
      if (next.done) break;
      await shot(page, `draw-card${String(n)}-${w}`);
    }
    await expect(page.locator('#arcadeResults h1')).toBeVisible();
    await page.waitForFunction('window.__TTE__.settled()');
    await shot(page, `draw-results-${w}`);
    console.log(`TMP ${w} announced ${await page.evaluate<string>(LIVE)}`);
    expect(errors).toEqual([]);
  });
}
