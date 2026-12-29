import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Temporary look (rare-match-ends-1229): time over, a draw and a refused download. Deleted after the run.
test.describe.configure({ retries: 0 });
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
  await page.evaluate(`window.__said = []; for (const id of ['liveRegion', 'liveRegionAssertive']) { const n = document.getElementById(id); if (n) new MutationObserver(() => { if (n.textContent) window.__said.push(id + ': ' + n.textContent); }).observe(n, { childList: true, characterData: true, subtree: true }); }`);
}

/** Steps with nobody pressing until a new round card or the results show; returns what they say. */
async function toNext(page: Page, seen: string): Promise<{ key: string; done: boolean; text: string }> {
  return page.evaluate<{ key: string; done: boolean; text: string }>(`(async () => {
    const a = window.__TTE__.arena;
    for (let i = 0; i < 900; i++) {
      if (!window.__TTE__.arena && !document.querySelector('#arcadeResults h1')) { await new Promise((r) => setTimeout(r, 100)); continue; }
      if (document.querySelector('#arcadeResults h1')) return { key: 'results', done: true, text: document.getElementById('arcadeResults').innerText };
      const r = await a.rounds();
      const key = r.result.visible ? r.result.kicker + ' ' + r.result.title : '';
      if (key && key !== ${JSON.stringify(seen)}) return { key, done: false, text: JSON.stringify(r) };
      a.step(10);
    }
    return { key: 'stuck', done: true, text: 'stuck' };
  })()`);
}

/** Player 1 walks to Player 2 and attacks, with no direction held, until the foe has lost some life. */
async function hit(page: Page): Promise<void> {
  console.log(`TMP hit ${await page.evaluate<string>(`(() => {
    const a = window.__TTE__.arena;
    a.step(100);
    const of = (t) => a.characters().find((c) => c.team === t);
    const start = of(1).hp;
    let i = 0;
    for (; i < 900 && of(1).hp > start - 8; i++) {
      const dx = of(1).x - of(0).x;
      const dy = of(1).y - of(0).y;
      const far = Math.abs(dx) > 220 || Math.abs(dy) > 60;
      const move = far ? (Math.abs(dx) > 220 ? (dx > 0 ? 8 : 4) : 0) | (Math.abs(dy) > 60 ? (dy > 0 ? 2 : 1) : 0) : 0;
      a.step(1, [move | (!far && i % 30 < 15 ? 16 : 0), 0]);
    }
    return JSON.stringify({ ticks: i, hp: [of(0).hp, of(0).maxHp, of(1).hp, of(1).maxHp], x: [of(0).x, of(1).x], y: [of(0).y, of(1).y] });
  })()`)}`);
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
    console.log(`TMP ${w} said ${await page.evaluate<string>(`window.__said.filter((t) => /round|match|draw|Sudden|Time|Download/i.test(t)).join(' || ')`)}`);
    console.log(`TMP ${w} focus ${await page.evaluate<string>(`document.activeElement ? document.activeElement.id + ' ' + document.activeElement.textContent : ''`)}`);
    expect(errors).toEqual([]);

    await page.evaluate(`window.__orig = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('refused'); };`);
    await page.locator('#downloadReplay').click();
    const status = page.locator('.matchEndDownloadStatus');
    await expect(status).toHaveText('Download failed. Try again.');
    await shot(page, `download-failed-${w}`);
    console.log(`TMP ${w} status ${JSON.stringify(await status.boundingBox())} buttons ${JSON.stringify(await page.locator('#downloadReplay').boundingBox())} scroll ${String(await page.evaluate<number>('document.documentElement.scrollHeight'))}`);
    await page.evaluate(`URL.createObjectURL = window.__orig`);
    const file = page.waitForEvent('download');
    await page.locator('#downloadReplay').click();
    console.log(`TMP ${w} retry file ${(await file).suggestedFilename()}`);
    await expect(status).toHaveText('');
  });

  test(`tmp draw at ${w}`, async ({ page }) => {
    test.setTimeout(100_000);
    const errors = collectErrors(page);
    await twoPlayers(page, size, '1', { arcadeStage: 'water', arcadePlayer: 'fiara', arcadeEnemy: 'fiara' });
    let seen = '';
    for (let n = 0; n < 5; n++) {
      const next = await toNext(page, seen);
      console.log(`TMP ${w} draw ${String(n)} ${next.text.replaceAll('\n', ' / ')} LIVE ${await page.evaluate<string>(LIVE)}`);
      seen = next.key;
      if (next.done) break;
      await shot(page, `draw-card${String(n)}-${w}`);
      if (n === 1) {
        console.log(`TMP ${w} banner ${await page.evaluate<string>(`(async () => { const a = window.__TTE__.arena; let r = await a.rounds(); for (let i = 0; i < 90 && !/SUDDEN/.test(r.main); i++) { a.step(5); r = await a.rounds(); } a.step(10); r = await a.rounds(); return r.main + ' / ' + r.sub + ' / ' + r.won.join('-'); })()`)}`);
        await shot(page, `draw-sudden-${w}`);
      }
    }
    await expect(page.locator('#arcadeResults h1')).toBeVisible();
    await page.waitForFunction('window.__TTE__.settled()');
    await shot(page, `draw-results-${w}`);
    console.log(`TMP ${w} said ${await page.evaluate<string>(`window.__said.filter((t) => /round|match|draw|Sudden|Time|Download/i.test(t)).join(' || ')`)}`);
    console.log(`TMP ${w} focus ${await page.evaluate<string>(`document.activeElement ? document.activeElement.id + ' ' + document.activeElement.textContent : ''`)}`);
    expect(errors).toEqual([]);
  });
}
