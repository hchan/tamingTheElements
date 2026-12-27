import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY picture spec (idea unseen-screens-look-check-1227): long gate, visual, removed before the final commit.
const CHARGE = 1 << 15;
const CYCLE = [16 | 32, 16 | (1 << 10), 16 | (1 << 6)];
const DIR = '.scratch/shots';
interface Box { x: number; y: number; w: number; h: number }

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(`(async () => { const a = window.__TTE__.arena; ${code} })()`);
const step = (page: Page, n: number, c0 = 0, c1 = 0): Promise<unknown> => run(page, `a.step(${String(n)}, [${String(c0)}, ${String(c1)}])`);
const say = (label: string, value: unknown): void => { console.log(`STATE ${label} ${JSON.stringify(value)}`); };

async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.screenshot({ path: `${DIR}/unseen-${name}.png` });
  await info.attach(`unseen-${name}`, { body: png, contentType: 'image/png' });
}

test.use({ viewport: { width: 1280, height: 720 } });

async function fight(page: Page): Promise<void> {
  await page.addInitScript(`(() => { const real = window.setTimeout.bind(window); window.setTimeout = (fn, ms, ...a) => real(fn, ms === 2500 ? 600000 : ms, ...a); })()`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await step(page, 110);
  await page.locator('#firstRunHint:not(.firstRunWait)').waitFor({ state: 'attached', timeout: 90_000 });
  await page.getByRole('button', { name: 'Got it' }).click();
  await frames(page);
}

/** Hits the foe (held in place) until the left combo counter shows `want` hits; returns the hits reached. */
const combo = (page: Page, x: number, y: number, want: number): Promise<number> => run<number>(page, `
  const [me, foe] = a.characters();
  const hold = () => { a.place(me.id, ${String(x)}, ${String(y)}, 0); a.place(foe.id, ${String(x + 80)}, ${String(y)}, 4); };
  const hp = () => a.characters().find((c) => c.id === foe.id).hp;
  a.setHp(foe.id, hp() < 60 ? 200 : hp());
  hold();
  const h0 = hp();
  for (let i = 0; i < 30 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
  const cycle = ${JSON.stringify(CYCLE)};
  let hits = 0;
  for (let t = 0; t < 300 && hits < ${String(want)}; t++) {
    a.step(1, [cycle[t % cycle.length], 0]);
    await new Promise((r) => requestAnimationFrame(r));
    hits = a.fx().comboBoxes.find((b) => b.team === 0)?.hits ?? 0;
  }
  return hits;`);

for (const variant of ['normal', 'hc-rm'] as const) {
  test.describe(variant, () => {
    if (variant === 'hc-rm') test.use({ reducedMotion: 'reduce', contrast: 'more' });

    test(`combo tally and join in ${variant}`, async ({ page }, info) => {
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await fight(page);
      say(`prompt ${variant}`, await page.locator('#joinIn').boundingBox());
      for (const [x, y] of [[920, 200], [880, 240]] as const) {
        const hits = await combo(page, x, y, 3);
        for (let i = 0; i < 12; i++) await frames(page);
        say(`combo ${variant} ${String(x)},${String(y)}`, { hits, prompt: await page.locator('#joinIn').boundingBox(), boxes: await run<(Box & { team: number; mode: string })[]>(page, 'return a.fx().comboBoxes.map((b) => ({ team: b.team, mode: b.mode, alpha: b.alpha, css: b.css }));') });
        await shot(page, info, `combo-join-${variant}-y${String(y)}`);
        say(`hud ${variant} ${String(y)}`, await run(page, 'return { numbers: a.fx().numberBoxes, chips: a.overlays().chips };'));
        await step(page, 200);
        await run(page, 'a.ageFx(true); for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r)); a.ageFx(false);');
      }
      expect.soft(errors).toEqual([]);
    });
  });
}
