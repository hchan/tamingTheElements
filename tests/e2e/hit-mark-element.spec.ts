import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { pickHitMarkCases } from './support/hit-mark-pick';
import { waitForArena } from './support/wait';

// Element hit marks (QA r47/r48/r49): the contact mark on a hit and the super burst are tinted and shaped per element.
// Screenshots go to HIT_SPARK_OUT when set (else the test output dir). Page-side code is passed as strings (no DOM lib).
const INTRO = 91;
// The pair stands above the earth stage's rocks (seed 7 puts one at x 409-529, y 346-506, covering the foe at y 360 and blocking Lavax and
// Cyclonius shots): y 250 keeps both boxes (80 tall) clear of rocks that start at y 334.
const PAIR_Y = 250;
const CASES: ReadonlyArray<readonly [string, string]> = [['fire', 'lavax'], ['water', 'curomo'], ['earth', 'rokcore'], ['air', 'cyclonius']];
const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');

async function open(page: Page, hero: string): Promise<void> {
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${hero}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate(`(() => {
    const a = window.__TTE__.arena;
    a.step(${String(INTRO)});
    const [me, foe] = a.characters();
    a.place(me.id, 300, ${String(PAIR_Y)}, 0);
    a.place(foe.id, 450, ${String(PAIR_Y)}, 4);
  })()`);
}
/** Mean colour of the saturated pixels that differ between two same-frame screenshots (mark hidden, mark shown) inside the foe's box: the hit mark alone. */
async function markColour(page: Page, before: Buffer, after: Buffer): Promise<{ r: number; g: number; b: number; n: number }> {
  return page.evaluate<{ r: number; g: number; b: number; n: number }>(
    `(async () => {
      const load = (b64) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + b64; });
      const px = async (b64) => { const i = await load(b64); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return { w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data }; };
      const a = await px(${JSON.stringify(before.toString('base64'))});
      const b = await px(${JSON.stringify(after.toString('base64'))});
      const x0 = Math.floor(a.w * 0.33), x1 = Math.floor(a.w * 0.52), y0 = Math.floor(a.h * (${String(PAIR_Y)} - 43) / 720), y1 = Math.floor(a.h * (${String(PAIR_Y)} + 115) / 720);
      let r = 0, g = 0, bl = 0, n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = (y * a.w + x) * 4;
        const dr = b.d[i] - a.d[i], dg = b.d[i + 1] - a.d[i + 1], db = b.d[i + 2] - a.d[i + 2];
        if (Math.abs(dr) + Math.abs(dg) + Math.abs(db) < 90) continue;
        const mx = Math.max(b.d[i], b.d[i + 1], b.d[i + 2]), mn = Math.min(b.d[i], b.d[i + 1], b.d[i + 2]);
        if (mx < 90 || (mx - mn) / mx < 0.3) continue;
        r += b.d[i]; g += b.d[i + 1]; bl += b.d[i + 2]; n++;
      }
      return { r: n ? r / n : 0, g: n ? g / n : 0, b: n ? bl / n : 0, n };
    })()`,
  );
}
const shotPath = (name: string, fallback: string): string => {
  const out = process.env['HIT_SPARK_OUT'];
  return out ? `${out}/${name}.png` : fallback;
};

// Full motion runs one element per UTC day (all with TTE_E2E_HIT_MARK_FULL=1). The reduced-motion mark and the super burst element are
// unit-tested (src/game/fx/hit-streak-view-elements.test.ts, super-runner-elements.test.ts; e2e-trophy-c5-batch-1223).
const FULL_MOTION = pickHitMarkCases(CASES, process.env, Date.now());
test.describe('full motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  for (const [element, hero] of FULL_MOTION) {
    test(`${element}: plain hit renders its element mark`, async ({ page }, info) => {
      test.slow(); // about 35 s alone; hit the 60 s limit in the long rest run (2026-12-31)
      const errors = collectErrors(page);
      await open(page, hero);
      const foeHp = (): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.characters()[1].hp`);
      const start = await foeHp();
      // Primary and secondary alternate in bursts: heroes differ in which one connects at this range.
      for (let i = 0; i < 80 && (await foeHp()) === start; i++) await page.evaluate(`window.__TTE__.arena.step(1, [${i % 8 < 4 ? '16' : '32'}, 0])`);
      expect(await foeHp()).toBeLessThan(start);
      await frames(page);
      const plain = await page.locator('#game canvas').screenshot({ path: shotPath(`hit-${element}-full`, info.outputPath('hit.png')) });
      expect(plain.length).toBeGreaterThan(2000);
      // Same frame with the mark layers hidden: the diff is the mark alone (not the swing, the hit flash or the ambient floor).
      await page.evaluate('window.__TTE__.arena.hitMarkHide(true)');
      await frames(page);
      const settled = await page.locator('#game canvas').screenshot();
      await page.evaluate('window.__TTE__.arena.hitMarkHide(false)');
      const m = await markColour(page, settled, plain);
      expect(m.n, `${element} mark has saturated pixels`).toBeGreaterThan(40);
      expect(errors).toEqual([]);
    });
  }
});
