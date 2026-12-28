// Temporary pictures and rectangles for versus-keys-list-1228. Removed in a later commit.
import { expect, test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

const run = <T,>(page: Page, code: string): Promise<T> => page.evaluate<T>(code);
const MEASURE = `(async () => {
  const a = window.__TTE__.arena;
  const r = (s) => { const n = document.querySelector(s); if (!n) return null; const b = n.getBoundingClientRect(); return b.width ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
  const spans = [...document.querySelectorAll('#arcadeKeysHint > *, #arcadeKeysHint')].map((n) => { const b = n.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, t: n.textContent.slice(0, 12), font: getComputedStyle(n).fontSize }; });
  return { canvas: r('#game canvas'), game: r('#game'), card: r('#firstRunHint'), spans, bar1: a.actionBarScreen(), bar2: a.actionBar2Screen(), hud: window.__TTE__.hudBars(), heroes: a.characters(), cam: await a.camera(), texts: a.hudTextSizes() };
})()`;

test('pictures of the two-player key list', async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Who plays').selectOption('local');
  await page.getByLabel('Player 1 hero 1').selectOption('sindarosa');
  await page.getByLabel('Player 1 hero 2').selectOption('pax');
  await page.getByLabel('Player 1 hero 3').selectOption('curomo');
  await page.getByLabel('Player 2 hero 1').selectOption('fiara');
  await page.getByLabel('Player 2 hero 2').selectOption('echo');
  await page.getByLabel('Player 2 hero 3').selectOption('lavax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await run(page, `window.__TTE__.arena.step(291)`);
  await expect(page.locator('#arcadeKeysHint')).toBeVisible();
  const all: Record<string, unknown> = {};
  for (const card of ['card', 'nocard'] as const) {
    if (card === 'nocard') await run(page, `document.getElementById('firstRunHint')?.remove()`);
    for (const [w, h] of [[1280, 720], [1600, 900], [1920, 1080]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await run(page, `window.dispatchEvent(new Event('resize'))`);
      await run(page, `window.__TTE__.arena.step(2)`);
      await frames(page);
      await run(page, `(() => { const n = document.getElementById('arcadeKeysHint'); n.style.transition = 'none'; n.style.opacity = '1'; })()`);
      const name = `${String(w)}x${String(h)}-${card}`;
      all[name] = await run(page, MEASURE);
      await page.screenshot({ path: info.outputPath(`${name}.png`) });
    }
  }
  writeFileSync(info.outputPath('rects.json'), JSON.stringify(all));
  expect(errors).toEqual([]);
});
