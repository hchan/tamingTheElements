import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Hard-CC body overlays (iced 11, downed 12, silenced 13, dazed 10): one cropped screenshot per CC and a no-CC baseline at the same tick.
// Shots are attached to the run (a PC run returns them) and, with SHOT_DIR, saved there. Long gate: visual, about 10 s.

const INTRO = 91;
const HOLD_TICKS = 200;
const SHOT_DIR = process.env['SHOT_DIR'];
// `after` steps past the hold end (status lasts 30 ticks) to land inside the 10-tick rise beat.
const RISE_HOLD = 30;
const CASES: readonly { name: string; status: number; kind: string; hold?: number; after?: number }[] = [
  { name: 'baseline', status: 0, kind: 'none' },
  { name: 'iced', status: 11, kind: 'iced' },
  { name: 'downed', status: 12, kind: 'downed' },
  { name: 'silenced', status: 13, kind: 'silenced' },
  { name: 'dazed', status: 10, kind: 'dazed' },
  { name: 'downed-rise-mid', status: 12, kind: 'none', hold: RISE_HOLD, after: 5 },
];

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

for (const c of CASES) {
  test(`hard-CC look: ${c.name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade,cc#arcade`);
    await page.getByLabel('Your race').selectOption('curomo');
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    const ids = await page.evaluate<[number, number]>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); return [m.id, f.id]; })()`);
    if (c.status !== 0) await page.evaluate(`window.__TTE__.arena.grantStatus(${String(ids[1])}, ${String(c.status)}, ${String(c.hold ?? HOLD_TICKS)})`);
    if (c.after === undefined) {
      // Same reason: the downed hold eases in over 4 view frames, so the last ticks go one frame each.
      await page.evaluate(`window.__TTE__.arena.step(7)`);
      for (let i = 0; i < 5; i++) {
        await page.evaluate(`window.__TTE__.arena.step(1)`);
        await frames(page);
      }
    } else {
      // The CC view reads the tick once per frame: step the hold in one go, then the rise one tick (and frame) at a time so the beat is drawn.
      await page.evaluate(`window.__TTE__.arena.step(${String(c.hold ?? HOLD_TICKS)})`);
      for (let i = 0; i < c.after + 1; i++) {
        await page.evaluate(`window.__TTE__.arena.step(1)`);
        await frames(page);
      }
    }
    await frames(page);
    const p = await page.evaluate<{ heroes: { id: number; kind: string; parts: number; segs: number }[] }>(`window.__TTE__.arena.ccFx()`);
    const h = p.heroes.find((k) => k.id === ids[1]);
    expect(h?.kind ?? 'none').toBe(c.kind);
    const box = await page.locator('#game canvas').boundingBox();
    const at = await page.evaluate<{ x: number; y: number; w: number; h: number; cam: { camZoom: number; scrollX: number } } | undefined>(
      `(async () => { const a = window.__TTE__.arena; const k = a.characters().find((q) => q.id === ${String(ids[1])}); return k && { x: k.x, y: k.y, w: k.w, h: k.h, cam: await a.camera() }; })()`,
    );
    if (!box || !at) throw new Error('no canvas or hero');
    const k = box.width / 1280;
    const cx = box.x + (at.x + at.w / 2 - at.cam.scrollX) * at.cam.camZoom * k;
    const cy = box.y + (at.y + at.h * 0.8) * at.cam.camZoom * k;
    const body = await page.screenshot({ clip: { x: Math.max(0, cx - 260), y: Math.max(0, cy - 190), width: 640, height: 260 } });
    await test.info().attach(`cc-${c.name}`, { body, contentType: 'image/png' });
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      writeFileSync(`${SHOT_DIR}/cc-${c.name}.png`, body);
    }
    expect(errors).toEqual([]);
    await page.evaluate(`window.__TTE__.settled()`);
  });
}

// Mid-rise tilt (long gate: visual, about 10 s): the drawn rotation, one view frame per tick, against the smoothstep ease from the downed tip.
// The CC view reads the tick once per frame, so a burst `step(n)` would collapse the whole rise into its first frame; step one tick at a time.
const RISE_TICKS = 10;
const DOWNED_DEG = 75;
const TILT_TOL_DEG = 1;
test('downed rise tilt follows the smoothstep at 25/50/75 %', async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
  await page.goto(`${START}&ff=arcade,cc#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const id = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 400, 360, 0); a.place(f.id, 900, 360, 4); a.grantStatus(f.id, 12, ${String(RISE_HOLD)}); return f.id; })()`);
  const degs: number[] = [];
  for (let i = 0; i < RISE_HOLD + RISE_TICKS + 4; i++) {
    await page.evaluate(`window.__TTE__.arena.step(1)`);
    await frames(page);
    const rot = await page.evaluate<number | undefined>(`window.__TTE__.arena.sheets().then((s) => s && s.characters.find((c) => c.id === ${String(id)})?.rotation)`);
    degs.push(Math.round((Math.abs(rot ?? NaN) * 180) / Math.PI * 10) / 10);
  }
  // The last frame at the held tip is rise tick 0; ticks 2, 5 and 7 (20, 50, 70 %) are the whole-tick samples nearest 25/50/75 %.
  const r0 = degs.lastIndexOf(DOWNED_DEG);
  expect(r0).toBeGreaterThan(0);
  for (const k of [2, 5, 7]) {
    const fade = 1 - k / RISE_TICKS;
    const want = DOWNED_DEG * fade * fade * (3 - 2 * fade);
    expect(Math.abs((degs[r0 + k] ?? NaN) - want), `rise tick ${String(k)}: ${String(degs[r0 + k])} vs ${String(want)} deg`).toBeLessThanOrEqual(TILT_TOL_DEG);
  }
  expect(degs[r0 + RISE_TICKS]).toBe(0);
  await page.evaluate(`window.__TTE__.settled()`);
});
