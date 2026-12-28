import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY (first-fight-card-tall-window-1227): measures the first-fight card against the picture and takes before/after shots.
const shotDir = process.env['SHOT_DIR'] ?? 'test-results/card-shots';
const FRACTIONS = [1, 0.875, 0.781, 0.6875, 0.625];
const WINDOWS = [[1280, 720], [1920, 1080], [900, 700], [800, 1000], [2200, 800]] as const;
/** The rules before the fix, laid over the new sheet for the "before" picture. */
const OLD = `.firstRunHint{bottom:calc(13.2% + 4px)!important;display:revert!important}
@media (max-height:800px){.firstRunHint:not(.firstRunWait){display:grid!important;font-size:16px!important;line-height:1.3!important;padding:.3em .7em!important;max-width:min(90em,92%)!important}}
@media (min-height:801px){.firstRunHint:not(.firstRunWait){display:block!important;max-width:min(60em,88%)!important;font-size:clamp(16px,1.5vh,24px)!important;padding:.4em .7em!important;line-height:1.3!important}.firstRunHint .firstRunMore{display:block!important}.firstRunHint h2{margin:0 0 .2em!important}.firstRunHint p{margin:.2em 0!important}.firstRunHint .firstRunDone{margin-top:.3em!important}}
.firstRunHint.firstRunTwo:not(.firstRunWait){bottom:calc(21.5% + 8px)!important}
#arcadeKeysHint{top:auto!important;bottom:40%!important}`;

async function prepare(page: Page): Promise<void> {
  await page.addInitScript(`(() => {
    localStorage.removeItem('tte.firstRunHint');
    const real = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 || ms === 8000 ? 600000 : ms, ...a);
  })()`);
}

async function fight(page: Page, two: boolean): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  if (two) {
    await page.getByLabel('Who plays').selectOption('local');
    await page.getByLabel('Team').selectOption('1');
  }
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page, { timeout: 90_000 });
  await page.evaluate(`window.__TTE__.arena.step(300)`);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
}

const MEASURE = `(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
  const canvas = r(document.querySelector('#game canvas'));
  const k = canvas.h / 720;
  const card = document.getElementById('firstRunHint');
  const done = card.querySelector('.firstRunDone');
  const d = r(done);
  const a = window.__TTE__.arena;
  const slots = [...a.actionBarScreen(), ...a.actionBar2Screen()];
  const titles = a.arenaTexts().filter((t) => ['HERO', 'COMMON', 'TEAM'].includes(t.text));
  const barTop = canvas.y + k * Math.min(...slots.map((s) => s.y), ...titles.map((t) => t.y));
  const hud = window.__TTE__.hudBars().flatMap((s) => [s.life, s.super]).filter(Boolean);
  const hudBottom = canvas.y + k * Math.max(...hud.map((h) => h.y + h.h));
  const c = r(card);
  const keys = document.getElementById('arcadeKeysHint');
  const kb = keys && getComputedStyle(keys).display !== 'none' ? r(keys) : null;
  return {
    canvas: [Math.round(canvas.w), Math.round(canvas.h), Math.round(canvas.y)],
    card: [Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h)],
    bar: Math.round(barTop),
    gapBar: Math.round(barTop - c.b),
    gapHud: Math.round(c.y - hudBottom),
    keysGap: kb ? Math.round(c.y - kb.b) : null,
    keysHud: kb ? Math.round(kb.y - hudBottom) : null,
    inside: c.x >= 0 && c.y >= 0 && c.r <= innerWidth && c.b <= innerHeight,
    gotIt: document.elementFromPoint(d.x + d.w / 2, d.y + d.h / 2) === done,
  };
})()`;
interface Row { canvas: number[]; card: number[]; bar: number; gapBar: number; gapHud: number; keysGap: number | null; keysHud: number | null; inside: boolean; gotIt: boolean }

async function size(page: Page, vw: number, vh: number, fraction: number): Promise<void> {
  await page.evaluate(`document.documentElement.style.setProperty('--canvas-fraction', '${String(fraction)}'); window.dispatchEvent(new Event('resize'))`);
  const want = Math.min(vh * fraction, (vw * fraction * 9) / 16);
  await expect.poll(async () => Math.abs(((await page.locator('#game canvas').boundingBox())?.height ?? 0) - want), { timeout: 30_000 }).toBeLessThan(2);
  await page.evaluate(`window.__TTE__.arena.step(2)`);
  // The bar re-lays itself out and republishes its height every fifth frame.
  await framesN(page, 12);
}

async function old(page: Page, on: boolean): Promise<void> {
  await page.evaluate(on
    ? `{ const s = document.createElement('style'); s.id = 'oldCard'; s.textContent = ${JSON.stringify(OLD)}; document.head.append(s); }`
    : `document.getElementById('oldCard').remove()`);
}

for (const two of [false, true]) {
  for (const [vw, vh] of two ? ([[1280, 720], [900, 700], [800, 1000], [1200, 1000]] as const) : WINDOWS) {
    const name = `${two ? 'two' : 'one'}-${String(vw)}x${String(vh)}`;
    test(`card ${name}`, async ({ page }) => {
      test.setTimeout(480_000);
      const errors = collectErrors(page);
      await page.setViewportSize({ width: vw, height: vh });
      await prepare(page);
      await fight(page, two);
      for (const fraction of two ? [1, 0.625] : FRACTIONS) {
        await size(page, vw, vh, fraction);
        const shot = fraction === 1 || fraction === 0.625;
        const tag = `${name}-${fraction === 1 ? 'largest' : 'smallest'}`;
        await old(page, true);
        const before = await page.evaluate<Row>(MEASURE);
        if (shot) await page.screenshot({ path: `${shotDir}/${tag}-before.png`, timeout: 120_000 });
        await old(page, false);
        const after = await page.evaluate<Row>(MEASURE);
        if (shot) await page.screenshot({ path: `${shotDir}/${tag}-after.png`, timeout: 120_000 });
        console.log(`CARD ${name} f=${String(fraction)} before=${JSON.stringify(before)}`);
        console.log(`CARD ${name} f=${String(fraction)} after=${JSON.stringify(after)}`);
        const at = `${name} at ${String(fraction)} ${JSON.stringify(after)}`;
        expect.soft(after.gapBar, `bar ${at}`).toBeGreaterThanOrEqual(0);
        expect.soft(after.gapHud, `hud ${at}`).toBeGreaterThanOrEqual(0);
        expect.soft(after.inside, `inside ${at}`).toBe(true);
        expect.soft(after.gotIt, `Got it ${at}`).toBe(true);
        if (after.keysGap !== null) expect.soft(after.keysGap, `keys ${at}`).toBeGreaterThanOrEqual(0);
        if (after.keysHud !== null) expect.soft(after.keysHud, `keys under HUD ${at}`).toBeGreaterThanOrEqual(0);
      }
      await page.locator('#firstRunHint .firstRunDone').click();
      await expect(page.locator('#firstRunHint')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
}
