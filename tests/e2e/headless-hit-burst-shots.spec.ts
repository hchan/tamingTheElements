import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { waitForArena } from './support/wait';

// Fixed-tick captures of the hit bursts (streak fan, hit-stop, camera shake) the headless-fixed-tick-shots spec leaves out
// (ideas/brainstorm/headless-screenshot-followups.md). manual=1 holds the sim; a light and a super hit are landed at melee range and
// a frame is saved at fixed ticks after the hit. Shots go to .scratch/headless-shots/ (or $SHOT_DIR) and are attached to the report.
const SUPER = 1 << 13;
const LIGHT = 32;
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
// Ticks after the landing tick at which a frame is saved, as the step taken since the previous frame.
const AFTER: ReadonlyArray<readonly [number, number]> = [[0, 0], [1, 1], [2, 1], [4, 2], [8, 4]];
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

for (const [label, cmd] of [['light', LIGHT], ['super', SUPER]] as const) {
  test(`fixed-tick hit burst frames (${label}): streak fan, hit-stop, shake`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7&p1=lavax&foe=fiara');
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(100)');
    const [m, f] = await page.evaluate<{ id: number }[]>('window.__TTE__.arena.characters()');
    expect(m && f).toBeTruthy();
    if (!m || !f) return;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(m.id)}, 500, 360, 0); a.place(${String(f.id)}, 640, 360, 4); a.setMeter(0, 1000); a.step(1); })()`);
    await shot(page, info, `burst-${label}-before`);
    const start = await hpOf(page, f.id);
    let landed = false;
    for (let i = 0; i < 40 && !landed; i++) {
      await page.evaluate(`window.__TTE__.arena.step(1, [${String(i === 0 ? cmd : 0)}, 0])`);
      landed = (await hpOf(page, f.id)) < start;
    }
    expect(landed, 'the blow landed').toBe(true);
    let tick = 0;
    for (const [t, n] of AFTER) {
      if (n > 0) await page.evaluate(`window.__TTE__.arena.step(${String(n)})`);
      tick = t;
      await shot(page, info, `burst-${label}-t${String(tick).padStart(2, '0')}`);
    }
    expect(errors).toEqual([]);
  });
}
