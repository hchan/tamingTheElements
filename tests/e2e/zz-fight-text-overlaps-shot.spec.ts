import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY screenshot spec (idea fight-text-overlaps-1227): long gate, visual, removed before the final commit.
// `window.tteTmpBefore` switches the fix off (temporary source toggle, removed with this spec).
const WEATHER = 1 << 14;
const CHARGE = 1 << 15;
const CYCLE = [48, 16 | (1 << 10), 16 | (1 << 6)];
const VARIANTS = ['before', 'after', 'after-hc-rm'] as const;
interface Box { x: number; y: number; w: number; h: number; alpha: number }

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(`(async () => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, c0 = 0, c1 = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(c0)}, ${String(c1)}])`);
const say = (label: string, value: unknown): void => { console.log(`STATE ${label} ${JSON.stringify(value)}`); };
const meets = (a: Box, x: number, y: number, w: number, h: number): boolean => a.x < x + w && a.x + a.w > x && a.y < y + h && a.y + a.h > y;

async function enter(page: Page, seed: number): Promise<void> {
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a); })()`);
  await page.goto(`/?manual=1&seed=${String(seed)}&ff=arcade#arcade`);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
}

const floor = async (page: Page): Promise<{ stage: number; chips: Box[]; gems: { x: number; y: number }[] }> => {
  await frames(page);
  return run(page, 'const t = await a.terrain(); const g = await a.gems(); return { stage: t.stage, chips: t.chips, gems: g ? g.gems : [] };');
};
const gemsUnderChips = (f: { chips: Box[]; gems: { x: number; y: number }[] }): number =>
  f.chips.filter((c) => c.alpha > 0 && f.gems.some((g) => meets(c, g.x - 32, g.y - 32, 64, 64))).length;

for (const variant of VARIANTS) {
  test.describe(variant, () => {
    test.use({ viewport: { width: 1280, height: 720 } });
    if (variant === 'after-hc-rm') test.use({ reducedMotion: 'reduce', contrast: 'more' });
    test.beforeEach(async ({ page }) => {
      test.setTimeout(420_000);
      if (variant === 'before') await page.addInitScript('window.tteTmpBefore = true');
    });

    test(`1 gems and the floor chip ${variant}`, async ({ page }, info) => {
      const errors = collectErrors(page);
      // Seeds where a weather swap puts the centre patch's chip under the centre gem (offline search of the layout).
      let shot = false;
      for (const seed of [50, 17, 84]) {
        await enter(page, seed);
        const first = await floor(page);
        await run(page, 'a.setWeatherCharge(0, 1000)');
        await step(page, 1, WEATHER, 0);
        await step(page, 70);
        let now = await floor(page);
        if (now.stage === first.stage) {
          await run(page, 'a.setWeatherCharge(1, 1000)');
          await step(page, 1, 0, WEATHER);
          await step(page, 70);
          now = await floor(page);
        }
        for (let i = 0; i < 4; i++) {
          await step(page, 8);
          now = await floor(page);
        }
        const hit = gemsUnderChips(now);
        say(`gem ${variant} seed=${String(seed)}`, { first: first.stage, stage: now.stage, gems: now.gems, chips: now.chips.filter((c) => c.alpha > 0), hit });
        await page.screenshot({ path: info.outputPath(`gem-${variant}-seed${String(seed)}.png`) });
        if (variant !== 'before') expect.soft(hit).toBe(0);
        shot ||= hit > 0;
        if (shot || (variant !== 'before' && seed === 50)) break;
      }
      if (variant === 'before') expect.soft(shot, 'no seed showed a gem under a chip').toBe(true);
      expect.soft(errors).toEqual([]);
    });

    test(`2 join-in prompt and the combo tally ${variant}`, async ({ page }, info) => {
      const errors = collectErrors(page);
      await enter(page, 7);
      const prompt = await page.locator('#joinIn').boundingBox();
      say(`prompt ${variant}`, prompt);
      for (const y of [200, 230]) {
        await run(page, `
          const [me, foe] = a.characters();
          a.place(me.id, 920, ${String(y)}, 0);
          a.place(foe.id, 1000, ${String(y)}, 4);
          const hp = () => a.characters().find((c) => c.id === foe.id).hp;
          const h0 = hp();
          for (let i = 0; i < 30 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
          const cycle = ${JSON.stringify(CYCLE)};
          let hits = 0;
          for (let t = 0; t < 300 && hits < 2; t++) {
            a.place(foe.id, 1000, ${String(y)}, 4);
            a.step(1, [cycle[t % cycle.length], 0]);
            if (t % 3 !== 2) continue;
            await new Promise((r) => requestAnimationFrame(r));
            hits = a.fx().comboBoxes.find((b) => b.team === 0)?.hits ?? 0;
          }
          a.ageFx(true);`);
        for (let i = 0; i < 20; i++) await frames(page);
        await run(page, 'a.ageFx(false)');
        await frames(page);
        const box = await run<(Box & { mode: string; hits: number }) | undefined>(page, 'return a.fx().comboBoxes.find((b) => b.team === 0);');
        say(`combo ${variant} y=${String(y)}`, box && { x: box.x, y: box.y, w: box.w, h: box.h, mode: box.mode, hits: box.hits, alpha: box.alpha });
        await page.screenshot({ path: info.outputPath(`prompt-${variant}-y${String(y)}.png`) });
        if (variant !== 'before' && box && prompt) expect.soft(meets(box, prompt.x, prompt.y, prompt.width, prompt.height)).toBe(false);
        await step(page, 200);
      }
      expect.soft(errors).toEqual([]);
    });

    test(`3 FINAL SECONDS and the life bar ${variant}`, async ({ page }, info) => {
      const errors = collectErrors(page);
      await enter(page, 7);
      let shown = false;
      for (let i = 0; i < 24 && !shown; i++) {
        await step(page, i < 7 ? 500 : 50);
        await frames(page);
        shown = await run<boolean>(page, "return a.hudTextSizes().some((t) => t.text === 'FINAL SECONDS');");
      }
      expect(shown).toBe(true);
      await step(page, 20);
      await frames(page);
      say(`cue ${variant}`, await run(page, "return a.hudTextSizes().filter((t) => /FINAL|WINS|Life|^\\d\\d$/.test(t.text)).map((t) => [t.text, Math.round(t.x), Math.round(t.y), Math.round(t.w), Math.round(t.h)]);"));
      await page.screenshot({ path: info.outputPath(`cue-${variant}.png`) });
      expect.soft(errors).toEqual([]);
    });
  });
}
