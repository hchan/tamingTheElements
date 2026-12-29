// TEMPORARY picture spec (career-page-reads-clearly-1228). Deleted before the final commit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { START, characters, collectErrors, fixture, seedViaGameMaster, startBattle, waitForReady, waitForRoute } from './parity/helpers';
import { frames } from './support/wait';

const DIR = process.env['SHOT_DIR'] ?? '.scratch/pics';
const SIZES = [
  [1280, 720],
  [1920, 1080],
] as const;

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await frames(page);
    writeFileSync(`${DIR}/${name}-${String(w)}.png`, await page.screenshot({ animations: 'disabled' }));
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await frames(page);
}

/** Contrast of each element's own text colour against the pixels behind it (text hidden for the sample). */
async function contrast(page: Page, label: string, selector: string): Promise<void> {
  const boxes = await page.evaluate<{ text: string; color: string; x: number; y: number; w: number; h: number }[]>(`(() => {
    return [...document.querySelectorAll(${JSON.stringify(selector)})].map((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      return { text: (n.textContent || '').trim().slice(0, 40), color: getComputedStyle(n).color, x: r.x, y: r.y, w: r.width, h: r.height };
    }).filter((b) => b.w > 0 && b.y < innerHeight);
  })()`);
  const style = await page.addStyleTag({
    content: '#menu * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }',
  });
  await frames(page);
  const png = (await page.screenshot({ animations: 'disabled' })).toString('base64');
  await style.evaluate((n) => (n as { remove: () => void }).remove());
  for (const b of boxes) {
    const res = await page.evaluate<string>(`(async () => {
      const bytes = Uint8Array.from(atob(${JSON.stringify(png)}), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const cv = new OffscreenCanvas(bmp.width, bmp.height);
      const g = cv.getContext('2d');
      g.drawImage(bmp, 0, 0);
      const d = g.getImageData(${String(Math.floor(b.x))}, ${String(Math.floor(b.y))}, ${String(Math.ceil(b.w))}, ${String(Math.ceil(b.h))}).data;
      const lum = (r, gg, bb) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(bb); };
      const [r, gg, bb] = ${JSON.stringify(b.color)}.match(/[\\d.]+/g).map(Number);
      const fg = lum(r, gg, bb);
      const all = [];
      for (let i = 0; i < d.length; i += 4) { const l = lum(d[i], d[i + 1], d[i + 2]); all.push((Math.max(fg, l) + 0.05) / (Math.min(fg, l) + 0.05)); }
      all.sort((a, z) => a - z);
      return 'worst ' + all[0].toFixed(2) + ' p5 ' + all[Math.floor(all.length * 0.05)].toFixed(2) + ' median ' + all[Math.floor(all.length / 2)].toFixed(2);
    })()`);
    console.log(`CONTRAST ${label} "${b.text}" ${b.color} at ${String(Math.round(b.x))},${String(Math.round(b.y))}: ${res}`);
  }
}

for (const [name, loser] of [['victory', 1], ['defeat', 0]] as const) {
  test(`career ${name} result page pictures`, async ({ page }) => {
    test.setTimeout(400_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    const save = fixture('v0-new-game');
    const first = save.garrison[0];
    if (first) first.experience = 4;
    await seedViaGameMaster(page, save);
    await page.goto(START);
    await waitForReady(page);
    await startBattle(page, 'enterBattlegroundContainer');
    const [who] = await characters(page, loser);
    await page.evaluate(`window.__TTE__.arena.setHp(${String(who?.id)}, 0); window.__TTE__.arena.step(1)`);
    await waitForRoute(page, '#victory');
    await page.evaluate(`window.__TTE__.settled()`);
    await frames(page);
    await shot(page, `career-${name}`);
    await contrast(page, name, '#menu .menuPage p, #menu .menuPage a, #menu .menuPage button');
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      if (await page.evaluate<boolean>(`document.activeElement?.textContent === 'Main Menu'`)) break;
    }
    await shot(page, `career-${name}-focus`);
    if (errors.length > 0) throw new Error(errors.join('\n'));
  });
}
