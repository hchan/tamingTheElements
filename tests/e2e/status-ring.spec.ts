import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Feet rings for freeze (5), slow (6), speed (7), tide (9) and daze (10) (painted plates, procedural until loaded) (ideas/done/status-effect-ring-art.md).
// SHOT_DIR=<dir> saves screenshots (headless; never needed to pass).

interface Ring {
  readonly id: number;
  readonly status: number;
  readonly scale: number;
}
const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const rings = (page: Page): Promise<readonly Ring[] | undefined> => page.evaluate<readonly Ring[] | undefined>(`window.__TTE__.arena.statusFx().then((s) => s && s.rings)`);

async function start(page: Page): Promise<readonly [number, number]> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('rokcore');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const ids = await page.evaluate<[number, number]>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 900, 360, 4); return [m.id, f.id]; })()`);
  await frames(page);
  return ids;
}

async function shot(page: Page, name: string, hero?: number): Promise<Buffer> {
  // Attached to the run (so a PC run returns them) and, with SHOT_DIR, saved there too. With a hero id: a tight crop around its feet.
  const canvas = page.locator('#game canvas');
  let clip: { x: number; y: number; width: number; height: number } | undefined;
  if (hero !== undefined) {
    const box = await canvas.boundingBox();
    const at = await page.evaluate<{ x: number; y: number; w: number; h: number; cam: { camZoom: number; scrollX: number } } | undefined>(
      `(async () => { const a = window.__TTE__.arena; const c = a.characters().find((k) => k.id === ${String(hero)}); return c && { x: c.x, y: c.y, w: c.w, h: c.h, cam: await a.camera() }; })()`,
    );
    if (box && at) {
      const k = box.width / 1280;
      const cx = box.x + (at.x + at.w / 2 - at.cam.scrollX) * at.cam.camZoom * k;
      const cy = box.y + (at.y + at.h * 0.8) * at.cam.camZoom * k;
      clip = { x: Math.max(0, cx - 160), y: Math.max(0, cy - 150), width: 320, height: 220 };
    }
  }
  const body = clip ? await page.screenshot({ clip }) : await canvas.screenshot();
  await test.info().attach(name, { body, contentType: 'image/png' });
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    writeFileSync(`${SHOT_DIR}/${name}.png`, body);
  }
  return body;
}

/** Number of pixels that differ between two PNG crops (decoded in the page; string form because the e2e tsconfig has no DOM lib). */
function pixelDiff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate<number>(`(async () => {
    const px = async (b64) => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
      const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
      c.drawImage(bmp, 0, 0);
      return c.getImageData(0, 0, bmp.width, bmp.height).data;
    };
    const p = await px('${a.toString('base64')}');
    const q = await px('${b.toString('base64')}');
    let n = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 12) n++;
    return n;
  })()`);
}

const grant = (page: Page, id: number, status: number, ticks: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.grantStatus(${String(id)}, ${String(status)}, ${String(ticks)})`);

for (const reduced of [false, true]) {
  test(`status rings draw, stack and clear${reduced ? ' (reduced motion)' : ''}`, async ({ page }) => {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    const [left, right] = await start(page);
    // State only, no screenshots (the pixel tiles are a separate test); the budget stays 300 s for a loaded PC.
    test.setTimeout(300_000);
    for (const [id, status] of [[left, 10], [left, 5], [right, 7], [right, 9]] as const) await grant(page, id, status, 140);
    await frames(page);
    await page.evaluate(`window.__TTE__.arena.step(2)`);
    await frames(page);
    await expect.poll(async () => (await rings(page))?.filter((r) => r.id === left).length ?? 0, { message: 'left hero rings' }).toBeGreaterThan(0);
    await page.evaluate(`window.__TTE__.arena.step(20)`);
    await frames(page);
    const mid = await rings(page);
    expect(mid?.filter((r) => r.id === right).map((r) => r.status).sort((a, b) => a - b)).toEqual([7, 9]);
    expect(mid?.filter((r) => r.id === left).map((r) => r.status)).toContain(5);
    expect(mid?.every((r) => [5, 6, 7, 9, 10].includes(r.status))).toBe(true);
    await page.evaluate(`window.__TTE__.arena.step(200)`);
    await frames(page);
    expect(await rings(page)).toEqual([]);
    // Stack: slow and tide on the same hero (state only; the pixel tiles are the next test).
    for (const st of [6, 9]) await grant(page, right, st, 100);
    await frames(page);
    await page.evaluate(`window.__TTE__.arena.step(14)`);
    await frames(page);
    await expect.poll(async () => (await rings(page))?.filter((r) => r.id === right).map((r) => r.status).sort((a, b) => a - b), { message: 'slow and tide stack' }).toEqual([6, 9]);
    expect(errors).toEqual([]);
  });

  // Same arena set-up, pixel half: the screenshot tiles. Split from the state test (2026-12-02): both halves in one test took 4.6 min on the PC (276 s of a 300 s budget; the nightly hit the limit), about 27 screenshots and 12 pixel diffs. The pixel half alone was still 4.4 min, so it is split again: left (freeze, slow, daze), right (speed, stack) and tide (the idle-noise sweep and five motion windows).
  for (const side of ['left', 'right', 'tide'] as const) test(`status ring tiles differ from no-status crops, ${side}${reduced ? ' (reduced motion)' : ''}`, async ({ page }) => {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    const [left, right] = await start(page);
    test.setTimeout(300_000);
    const mode = reduced ? 'reduced' : 'loop';
    await page.evaluate(`window.__TTE__.arena.step(40)`);
    await frames(page);
    const none = new Map<number, Buffer>();
    if (side === 'left') none.set(left, await shot(page, `none-${mode}`, left));
    else none.set(right, await shot(page, `none-right-${mode}`, right));
    let worstNoise = 0;
    if (side === 'tide') {
    // Sprite idle motion with no status, over the same 5 ticks used for the speed ring below.
    await page.evaluate(`window.__TTE__.arena.step(5)`);
    await frames(page);
    let prevIdle = await shot(page, `none-later-${mode}`, right);
    const noise = await pixelDiff(page, none.get(right) ?? Buffer.alloc(0), prevIdle);
    // The sprite's own idle animation is not part of the ring, and one 5-tick window can land on a still stretch of it (idle-noise 0 on the PC in reduced motion) while the tide window lands on a frame change. So the reduced-motion bound uses the worst 5-tick window over a short run of consecutive windows.
    // Only the reduced-motion bound reads worstNoise, so the normal-motion variant keeps the single window. Each extra window is ONE shot (5 ticks after the previous one) instead of the old 1-tick sweep that needed two shots per extra window: the nightly on d8d6dd8 hit the 300 s limit (216 s on a quiet PC run, about 10 s per shot).
    worstNoise = noise;
    for (let k = 0; k < (reduced ? 5 : 0); k++) {
      await page.evaluate(`window.__TTE__.arena.step(5)`);
      await frames(page);
      const next = await shot(page, `none-win${String(k)}-${mode}`, right);
      worstNoise = Math.max(worstNoise, await pixelDiff(page, prevIdle, next));
      prevIdle = next;
    }
    test.info().annotations.push({ type: 'idle-noise-px', description: `${String(noise)} (worst ${String(worstNoise)})` });
    }
    // One tile per status (a tight crop on the hero) plus a no-ring control.
    const tiles = [[left, 5, 'freeze'], [left, 6, 'slow'], [right, 7, 'speed'], [right, 9, 'tide'], [left, 10, 'daze']] as const;
    for (const [id, status, name] of tiles.filter(([id, st]) => (side === 'tide' ? st === 9 : st !== 9 && id === (side === 'left' ? left : right)))) {
      await grant(page, id, status, 100);
      await frames(page);
      await page.evaluate(`window.__TTE__.arena.step(14)`);
      await frames(page);
      await expect.poll(async () => (await rings(page))?.some((r) => r.id === id && r.status === status), { message: `${name} ring` }).toBe(true);
      const tile = await shot(page, `${name}-${mode}`, id);
      // Pixels: the ring changes the crop around the feet compared with the same hero without a status.
      expect(tile.equals(none.get(id) ?? Buffer.alloc(0)), `${name} crop differs from the no-status crop`).toBe(false);
      if (status === 9) {
        // Reduced motion freezes the tide ripples (its body loop is quiet, so only the ring moves); with motion on they expand (the timer arc still drains a little when reduced, so the bound is a few hundred px, not zero). Measured against the same hero's idle motion over the same 5 ticks.
        await page.evaluate(`window.__TTE__.arena.step(20)`);
        await frames(page);
        const settled = await shot(page, `${name}-settled-${mode}`, id);
        await page.evaluate(`window.__TTE__.arena.step(5)`);
        await frames(page);
        const later = await shot(page, `${name}-later-${mode}`, id);
        const moved = await pixelDiff(page, settled, later);
        // One 5-tick window can land on a quiet ripple phase (bimodal: 5.4k vs 21k px), so with motion on take the largest of three consecutive windows.
        // Reduced motion: the sprite's idle frame change can land in one window (16k px seen once), so a held ring is judged by the smallest of three windows; a moving ring would be large in all of them.
        // Cause (diagnosed from the code, not measured): the ring is drawn from view.tick, which only changes on arena.step, so the ring itself is deterministic; the flake is the hero sprite's idle frame landing inside one window (16k px) or none (0 px). Only fixed-tick stepping is used here; five consecutive windows make a "held" verdict need a quiet window with more chances to avoid the sprite frame change.
        let largest = moved;
        let smallest = moved;
        {
          let prev = later; // same tick as the w1 shot it replaces
          for (let w = 2; w <= 5; w++) {
            await page.evaluate(`window.__TTE__.arena.step(5)`);
            await frames(page);
            const next = await shot(page, `${name}-w${String(w)}-${mode}`, id);
            const d = await pixelDiff(page, prev, next);
            largest = Math.max(largest, d);
            smallest = Math.min(smallest, d);
            prev = next;
          }
        }
        test.info().annotations.push({ type: 'tide-motion-px', description: `${String(moved)} (largest ${String(largest)})` });
        if (reduced) expect(smallest, 'reduced motion: the tide ring holds still').toBeLessThanOrEqual(worstNoise + 600);
        // The tide plate (2026-11-27) is a static painted plate (only the timer arc and the hero idle move), so the old ripple bound (noise + 3000) no longer applies; the plate case just has to keep drawing something that changes.
        else expect(largest, 'tide ring keeps drawing between ticks').toBeGreaterThan(0);
      }
      await page.evaluate(`window.__TTE__.arena.step(110)`);
      await frames(page);
      await page.evaluate(`window.__TTE__.arena.step(40)`);
      await frames(page);
    }
    // Stack tile: slow and tide on the same hero.
    if (side === 'right') {
      for (const st of [6, 9]) await grant(page, right, st, 100);
      await frames(page);
      await page.evaluate(`window.__TTE__.arena.step(14)`);
      await frames(page);
      await expect.poll(async () => (await rings(page))?.filter((r) => r.id === right).map((r) => r.status).sort((a, b) => a - b), { message: 'slow and tide stack' }).toEqual([6, 9]);
      await shot(page, `stack-${mode}`, right);
    }
    expect(errors).toEqual([]);
  });
}

// Long gate (no @smoke): real arena fight, about 20 s. The freeze and daze plates load lazily on first use, with no console errors.
test('freeze and daze plates load lazily and the rings keep drawing', async ({ page }) => {
  const errors = collectErrors(page);
  const plateUrls: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/assets/img/fx/status/') && r.status() === 200) plateUrls.push(r.url());
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  const [left] = await start(page);
  test.setTimeout(150_000);
  expect(plateUrls, 'no plate is fetched before a ring needs it').toEqual([]);
  await grant(page, left, 5, 120);
  await grant(page, left, 10, 120);
  await frames(page);
  await page.evaluate(`window.__TTE__.arena.step(14)`);
  await expect.poll(() => plateUrls.map((u) => /([a-z]+)\.png/.exec(u)?.[1]).sort(), { message: 'plates fetched' }).toEqual(['daze', 'freeze']);
  await frames(page);
  await frames(page);
  expect((await rings(page))?.filter((r) => r.id === left).map((r) => r.status).sort((a, b) => a - b)).toEqual([5, 10]);
  await shot(page, 'plates-freeze-daze', left);
  expect(errors).toEqual([]);
});

// Long gate: slow (6) on the Arcade water floor. There is no separate water plate; plateStyle() tints slow.png amber with a dark outline, so this shoots that look for the art-director.
// Both frames (no status, slow) replay the same seeded run to the same tick with the same positions; only the status differs (art-director 2026-11-29).
async function waterFrame(page: Page, withSlow: boolean): Promise<Buffer> {
  if (withSlow) await page.goto('about:blank'); // the second frame must be a fresh load (a hash-only goto would keep the old arena)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
  // Curomo's weather swaps the stage to water after the telegraph (as arcade-stage-floors.spec.ts).
  await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(1 << 14)}, 0])`);
  await page.evaluate(`window.__TTE__.arena.step(60, [0, 0])`);
  await frames(page);
  expect(await page.evaluate<{ stage: number; backdrop: string } | undefined>('window.__TTE__.arena.terrain()')).toMatchObject({ stage: 2, backdrop: 'water' });
  const me = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 1500, 360, 4); return m.id; })()`);
  await page.evaluate(`window.__TTE__.arena.step(60, [0, 0])`);
  await frames(page);
  if (withSlow) await grant(page, me, 6, 100);
  await frames(page);
  await page.evaluate(`window.__TTE__.arena.step(14, [0, 0])`);
  await frames(page);
  if (withSlow) await expect.poll(async () => (await rings(page))?.some((r) => r.id === me && r.status === 6), { message: 'slow ring' }).toBe(true);
  return shot(page, withSlow ? 'water-slow' : 'water-none', me);
}

test('slow ring on the water floor draws (shot)', async ({ page }) => {
  const errors = collectErrors(page);
  test.setTimeout(240_000);
  const bare = await waterFrame(page, false);
  const tile = await waterFrame(page, true);
  expect(tile.equals(bare), 'slow ring changes the crop on water').toBe(false);
  expect(errors).toEqual([]);
});
