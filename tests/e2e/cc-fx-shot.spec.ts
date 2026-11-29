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
    await page.evaluate(`window.__TTE__.arena.step(${String(c.after === undefined ? 12 : (c.hold ?? HOLD_TICKS) + c.after)})`);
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
    const body = await page.screenshot({ clip: { x: Math.max(0, cx - 240), y: Math.max(0, cy - 190), width: 480, height: 260 } });
    await test.info().attach(`cc-${c.name}`, { body, contentType: 'image/png' });
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      writeFileSync(`${SHOT_DIR}/cc-${c.name}.png`, body);
    }
    expect(errors).toEqual([]);
    await page.evaluate(`window.__TTE__.settled()`);
  });
}
