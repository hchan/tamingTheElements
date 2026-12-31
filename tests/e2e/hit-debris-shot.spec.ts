import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Fixed-tick captures of the defender debris layer (ideas/done/qa-hit-feel-r34-r40.md): a plain hit lands at melee range
// and the victim's own-element pieces are shot at ticks 0, 2 and 6 after the landing. Shots go to .scratch/hit-debris/ (or $SHOT_DIR).
const DIR = process.env['SHOT_DIR'] ?? '.scratch/hit-debris';
const CASES: ReadonlyArray<readonly [string, string]> = [['fire', 'fiara'], ['earth', 'rokcore']];
const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await frames(page);
  const png = await page.locator('#game canvas').screenshot({ path: `${DIR}/${name}.png` });
  await info.attach(name, { body: png, contentType: 'image/png' });
  expect(png.length).toBeGreaterThan(2000);
}
const hpOf = (page: Page, id: number): Promise<number> =>
  page.evaluate<number>(`window.__TTE__.arena.characters().find((c) => c.id === ${String(id)}).hp`);

for (const [element, foe] of CASES) {
  test(`defender debris frames (${element} victim)`, async ({ page }, info) => {
    test.slow(); // about 35 s alone; hit the 60 s limit in the long rest run (2026-12-31)
    const errors = collectErrors(page);
    await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=curomo&foe=${foe}`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(100)');
    const [m, f] = await page.evaluate<{ id: number }[]>('window.__TTE__.arena.characters()');
    expect(m && f).toBeTruthy();
    if (!m || !f) return;
    let landed = false;
    for (const gap of [160, 120, 90, 70, 55]) {
      await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(m.id)}, 500, 360, 0); a.place(${String(f.id)}, ${String(500 + gap)}, 360, 4); a.step(1); })()`);
      const start = await hpOf(page, f.id);
      for (let i = 0; i < 40 && !landed; i++) {
        await page.evaluate(`window.__TTE__.arena.step(1, [${String(i === 0 ? 32 : 0)}, 0])`);
        landed = (await hpOf(page, f.id)) < start;
      }
      if (landed) break;
    }
    expect(landed, 'the blow landed').toBe(true);
    let prev = 0;
    for (const t of [0, 2, 6]) {
      if (t > prev) await page.evaluate(`window.__TTE__.arena.step(${String(t - prev)})`);
      prev = t;
      await shot(page, info, `debris-${element}-t${String(t).padStart(2, '0')}`);
    }
    expect(errors).toEqual([]);
  });
}
