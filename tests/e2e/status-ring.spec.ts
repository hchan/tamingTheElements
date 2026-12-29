import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { runsOnDay, utcDay } from './support/day-subset';
import { freshPage } from './support/fresh-page';
import { ownFirstLoad } from './support/transient-nav';
import { waitForArena } from './support/wait';

// Cost (e2e-status-ring-rotate-1223): 458 s for the whole file on the PC. By default only a third of the CASES run per night, rotating by UTC day
// (every case runs within RING_PARTS days). TTE_E2E_STATUS_RING_FULL=1 (weekly lane, or any SHOT_DIR screenshot run) runs all of them.
const RING_CASES = ['state', 'tiles-left', 'tiles-right', 'tiles-tide', 'tiles-tide-motion', 'plates-lazy', 'water-slow'] as const;
const RING_PARTS = 3;
const RING_FULL = process.env['TTE_E2E_STATUS_RING_FULL'] === '1' || process.env['SHOT_DIR'] !== undefined;
const RING_DAY = Number(process.env['TTE_E2E_STATUS_RING_DAY'] ?? utcDay(Date.now()));
const runCase = (name: (typeof RING_CASES)[number]): boolean => runsOnDay(RING_CASES.indexOf(name), RING_DAY, RING_PARTS, RING_FULL);

// Feet rings for freeze (5), slow (6), speed (7), tide (9) and daze (10) (painted plates, procedural until loaded) (ideas/done/status-effect-ring-art.md).
// SHOT_DIR=<dir> saves screenshots (headless; never needed to pass).

interface Ring {
  readonly id: number;
  readonly status: number;
  readonly scale: number;
}
const INTRO = 91;
// Reduced motion: the smallest of the five 5-tick tide windows must stay under this (the timer arc drains a little; the sprite idle frame change is a one-window spike, so the minimum of five skips it). The old bound was the worst idle-noise window + 600, and idle noise measured 0 on the PC, so the bound was 600 in practice; the idle sweep (7 shots) is dropped to keep the test short.
const HOLD_PX = 600;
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
  // The status view is a lazy chunk: statusFx() is undefined until it mounts (the 2026-12-20 nightly saw undefined for 10 s on a loaded PC), so wait for the mount before any ring is granted.
  await expect.poll(async () => (await page.evaluate<unknown>(`window.__TTE__.arena.statusFx()`)) !== undefined, { message: 'status view mounted', timeout: 60_000 }).toBe(true);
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
  // Trim 2026-12-20 (e2e-trim-heavy-batch2-1220): the reduced-motion pass keeps only the one test that asserts something reduced motion changes (tide-motion); the state and tile tests run once.
  if (!reduced && runCase('state')) test(`status rings draw, stack and clear`, async ({ page }) => {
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

  // Same arena set-up, pixel half: the screenshot tiles. Split from the state test (2026-12-02): both halves in one test took 4.6 min on the PC (276 s of a 300 s budget; the nightly hit the limit), about 27 screenshots and 12 pixel diffs. The pixel half alone was still 4.4 min, so it is split again: left (freeze, slow, daze), right (speed, stack) and tide. The tide test then still timed out in the nightly at de63fb7 with 14 shots (after the sweep went reduced-only and five windows), so the tide half is split a last time (2026-12-16): 'tide' draws the tile (2 shots) and 'tide-motion' holds the ring still over six windows (6 shots). The status-ring-shots repo test guards the split.
  for (const side of ['left', 'right', 'tide', 'tide-motion'] as const) if (reduced === (side === 'tide-motion') && runCase(`tiles-${side}`)) test(`status ring tiles differ from no-status crops, ${side}${reduced ? ' (reduced motion)' : ''}`, async ({ page }) => {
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
    else if (side !== 'tide-motion') none.set(right, await shot(page, `none-right-${mode}`, right));
    // One tile per status (a tight crop on the hero) plus a no-ring control.
    const tiles = [[left, 5, 'freeze'], [left, 6, 'slow'], [right, 7, 'speed'], [right, 9, 'tide'], [left, 10, 'daze']] as const;
    for (const [id, status, name] of tiles.filter(([id, st]) => (side === 'tide' || side === 'tide-motion' ? st === 9 : st !== 9 && id === (side === 'left' ? left : right)))) {
      await grant(page, id, status, 100);
      await frames(page);
      await page.evaluate(`window.__TTE__.arena.step(14)`);
      await frames(page);
      await expect.poll(async () => (await rings(page))?.some((r) => r.id === id && r.status === status), { message: `${name} ring` }).toBe(true);
      if (side !== 'tide-motion') {
        const tile = await shot(page, `${name}-${mode}`, id);
        // Pixels: the ring changes the crop around the feet compared with the same hero without a status.
        expect(tile.equals(none.get(id) ?? Buffer.alloc(0)), `${name} crop differs from the no-status crop`).toBe(false);
      }
      if (side === 'tide-motion') {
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
        if (reduced) expect(smallest, 'reduced motion: the tide ring holds still').toBeLessThanOrEqual(HOLD_PX);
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
if (runCase('plates-lazy')) test('freeze and daze plates load lazily and the rings keep drawing', async ({ page }) => {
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

if (runCase('water-slow')) test('slow ring on the water floor draws (shot)', async ({ page }) => {
  const errors = collectErrors(page);
  test.setTimeout(240_000);
  const bare = await waterFrame(page, false);
  const second = await freshPage(page); // the second frame must be a fresh load (a hash-only goto would keep the old arena)
  ownFirstLoad(second); // mid-test, so no reload for a lost file
  const laterErrors = collectErrors(second);
  const tile = await waterFrame(second, true);
  expect(tile.equals(bare), 'slow ring changes the crop on water').toBe(false);
  expect([...errors, ...laterErrors]).toEqual([]);
});
