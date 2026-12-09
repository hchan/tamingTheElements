import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Hero size on screen (qa-hero-scale-small): at the framing the pan camera settles on, a normal hero fills a fighting-game share
// of the picture height. The numeric floor (box x scale x zoom / 720 >= 0.18) is pinned in src/game/views/hero-scale.test.ts; this
// keeps one real-game smoke at 1280x720 that the live camera reaches that zoom.
const SHOT_DIR = process.env['HERO_SHOT_DIR'];

for (const [w, h] of [[1280, 720]] as const) {
  test(`Arcade hero is at least 18% of the picture height at ${String(w)}x${String(h)}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(91)`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 800, 380, 0); a.place(foe.id, 1000, 380, 4); })()`);
    await expect.poll(async () => page.evaluate<number>(`window.__TTE__.arena.camera().then((c) => c.camZoom)`), { timeout: 10_000, message: 'camera zooms in on the placed fighters' }).toBeGreaterThan(0.9);
    const frac = await page.evaluate<number>(`window.__TTE__.arena.camera().then((c) => (80 * 2 * c.zoom) / 720)`);
    if (SHOT_DIR !== undefined) await page.screenshot({ path: `${SHOT_DIR}/hero-${String(w)}.png` });
    expect(frac).toBeGreaterThanOrEqual(0.18);
    expect(errors).toEqual([]);
  });
}

// WALL-3a: a hero pinned at either wall is drawn inside the arena on every frame. The sprite is tucked inside the wall, but the
// pose rotation and the hit recoil/lunge shove are applied after the tuck; the view clamps the rotated body box last.
for (const [name, meX, meDir, foeX, foeDir] of [['left', 0, 0, 200, 4], ['right', 1840, 4, 1560, 0]] as const) {
  test(`a hero pinned at the ${name} wall is drawn inside the arena on every frame (WALL-3a)`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(91)`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(meX)}, 380, ${String(meDir)}); a.place(foe.id, ${String(foeX)}, 380, ${String(foeDir)}); })()`);
    // The whole loop runs inside the page (one round trip): under load a SwiftShader frame takes ~100 ms, so the old 4 round
    // trips + 2 frames per iteration x 250 iterations overran the test timeout. It stops as soon as the evidence is in
    // (rows, hits, a lean seen), with 250 iterations as the cap.
    const { rows, hits, leaned, spill } = await page.evaluate<{ rows: number; hits: number; leaned: number; spill: number }>(`(async () => {
      const a = window.__TTE__.arena;
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      let rows = 0, hits = 0, leaned = 0, spill = 0;
      for (let i = 0; i < 250 && !(rows >= 100 && hits >= 3 && leaned >= 1); i++) {
        // read the hero's HP (a drop is a hit), heal it so it keeps fighting at the wall, then advance two ticks
        const [me] = a.characters();
        if (me.hp < me.maxHp) hits++;
        a.setHp(me.id, me.maxHp);
        a.stepLive(2);
        await frame();
        const id = a.characters()[0].id;
        const sheets = await a.sheets();
        for (const r of sheets?.characters ?? []) {
          if (r.id !== id) continue;
          rows++;
          if (Math.abs(r.rotation) >= 0.02) leaned++;
          if (r.boxL < -0.5 || r.boxR > 1920.5) spill++;
        }
      }
      return { rows, hits, leaned, spill };
    })()`);
    expect(spill, 'frames with the drawn box past a wall').toBe(0);
    expect(rows).toBeGreaterThanOrEqual(100);
    expect(hits).toBeGreaterThanOrEqual(3);
    expect(leaned).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}
