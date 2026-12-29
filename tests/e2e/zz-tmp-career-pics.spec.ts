// TEMPORARY picture spec (career-page-reads-clearly-1228). Deleted before the final commit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { START, collectErrors, fixture, goToHash, seedViaGameMaster, waitForReady } from './parity/helpers';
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
    writeFileSync(`${DIR}/${name}-${String(w)}.png`, await page.screenshot({ fullPage: true }));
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
  const png = (await page.screenshot()).toString('base64');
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

test('career page and Settings title pictures', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await seedViaGameMaster(page, { ...fixture('v0-ch4'), completeTime: 1577836860000 });
  await page.goto(START);
  await waitForReady(page);
  await goToHash(page, '#currentObjectives');
  await page.getByRole('button', { name: 'Begin next chapter' }).waitFor();
  await shot(page, 'objectives-ch4-beaten');
  await contrast(page, 'objectives', '#menu .menuPage p, #menu .menuPage a, #menu .menuPage button, #menu .abilityNotice strong, #menu .abilityNotice div div');
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    if (await page.evaluate<boolean>(`document.activeElement?.textContent === 'Back'`)) break;
  }
  await shot(page, 'objectives-ch4-back-focus');
  await page.getByRole('button', { name: 'Begin next chapter' }).click();
  await page.waitForURL(/#garrison/);
  await frames(page);
  await shot(page, 'after-advance-garrison');
  await goToHash(page, '#currentObjectives');
  await page.getByRole('heading', { name: 'Chapter 5 Objectives' }).waitFor();
  await shot(page, 'objectives-ch5');
  await goToHash(page, '#settings');
  await page.locator('#settingsPlayerTitle').waitFor({ state: 'attached' });
  await shot(page, 'settings-title');
  await page.locator('#settingsPlayerTitle').scrollIntoViewIfNeeded();
  await frames(page);
  writeFileSync(`${DIR}/settings-title-scrolled-1280.png`, await page.screenshot());
  await contrast(page, 'settings', '#menu .playerTitle, #menu .menuPage > a, #menu .settingsForm a, #menu .settingsForm summary');
  await goToHash(page, '#keyBindings');
  await frames(page);
  await shot(page, 'key-bindings');
  await goToHash(page, '#main');
  await frames(page);
  await shot(page, 'main-menu');
  // The unfinished chapter 4 page and chapter 2 (two objective lines) use the same page.
  await seedViaGameMaster(page, fixture('v0-ch2'));
  await page.goto(START);
  await waitForReady(page);
  await goToHash(page, '#currentObjectives');
  await page.getByRole('heading', { name: 'Chapter 2 Objectives' }).waitFor();
  await shot(page, 'objectives-ch2');
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
