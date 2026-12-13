import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// qa-r125: the combo counter must not draw over the super cut-in band (hud/combo-cut.ts). Long gate: visual, about 20 s.
// SHOT_DIR=<dir> saves a headless screenshot there.
const CHARGE = 1 << 15;
const SUPER = 1 << 13;
const CYCLE = [48, 16 | (1 << 10), 16 | (1 << 6)];
const SHOT_DIR = process.env['SHOT_DIR'];

interface Box { x: number; y: number; w: number; h: number; alpha: number; team: number; hits: number }
const raf2 = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('combo counter is hidden where it overlaps the super cut-in band', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  test.setTimeout(180_000); // SwiftShader draws a frame in 100+ ms under load; the loop below awaits a few
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  // Combo on the foe pinned at a spot, then a super while the counter is still held.
  const hits = await page.evaluate<number>(`(async () => {
    const a = window.__TTE__.arena;
    a.step(91);
    const [me, foe] = a.characters();
    a.place(me.id, 700, 380, 0);
    a.place(foe.id, 780, 380, 4);
    const hp = () => a.characters().find((c) => c.id === foe.id).hp;
    const h0 = hp();
    // Charge until the arrival hit lands (the foe must stand in reach, as in combo-anchor.spec.ts).
    for (let i = 0; i < 20 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
    const cycle = ${JSON.stringify(CYCLE)};
    let hits = 0;
    // Step the sim in chunks and draw one frame per chunk (the HUD only sees the combo on a drawn frame).
    for (let t = 0; t < 300 && hits < 3; t++) {
      a.place(foe.id, 780, 380, 4);
      a.step(1, [cycle[t % cycle.length], 0]);
      if (t % 3 !== 2) continue;
      await new Promise((r) => requestAnimationFrame(r));
      hits = a.fx().comboBoxes.find((b) => b.team === 0)?.hits ?? 0;
    }
    // Let the last swing recover so the super command is accepted (arcade-super.spec.ts casts from idle).
    a.step(30);
    a.setMeter(0, 1000);
    a.step(1, [${String(SUPER)}, 0]);
    return hits;
  })()`);
  expect(hits, `the combo on the foe reached 3 hits within 300 ticks (last count ${String(hits)})`).toBeGreaterThanOrEqual(3);
  await raf2(page);
  await page.evaluate(`window.__TTE__.arena.step(4)`);
  // The cinematic code loads on the first super, then follows the view tick: poll, drawing a frame per try.
  await expect
    .poll(async () => { await raf2(page); return (await page.evaluate<{ y: number } | undefined>(`window.__TTE__.arena.superFx().then((f) => f?.band)`))?.y !== undefined; }, { message: 'the super cut-in is up' })
    .toBe(true);
  const probe = await page.evaluate<{ band: { y: number; ext: number } | undefined; boxes: Box[] }>(
    `(async () => ({ band: (await window.__TTE__.arena.superFx())?.band, boxes: window.__TTE__.arena.fx().comboBoxes }))()`,
  );
  expect(probe.band, 'the super cut-in is up').toBeDefined();
  const band = probe.band as { y: number; ext: number };
  const mine = probe.boxes.find((b) => b.team === 0);
  expect(mine, 'the combo counter is still shown').toBeDefined();
  const b = mine as Box;
  const overlaps = b.y + b.h > band.y - band.ext && b.y < band.y + band.ext;
  expect(overlaps, `the counter (y ${String(b.y)}..${String(b.y + b.h)}) overlaps the band (${String(band.y)} +- ${String(band.ext)}), so this test is not vacuous`).toBe(true);
  expect(b.alpha, 'the combo counter is hidden over the cut-in band').toBe(0);
  await testInfo.attach('combo-super-cutin', { body: await page.locator('#game canvas').screenshot(), contentType: 'image/png' });
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/combo-super-cutin.png` });
  }
  expect(errors).toEqual([]);
});
