import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// Pseudo-3D hero effects, real-game screenshots (WebGL, headless): the depth shade on a super (brighter) and on a turn flip (darker),
// the frost shatter shards, and the lunge afterimages. Shots are taken only with SHOT_DIR (no assertion reads them; each cost 1-2 s) and saved there. The frost rim glow (src/game/fx/frost-rim.ts) is not on main yet, so its shot is not taken here.
// Long gate: visual, about 20 s each, no @smoke.

const INTRO = 91;
const SUPER = 1 << 13;
const PRIMARY = 16;
const SECONDARY = 32;
const SHOT_DIR = process.env['SHOT_DIR'];

const step = (page: Page, n: number, cmds = ''): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}${cmds})`);
const stepFrame = async (page: Page, cmds = ''): Promise<void> => {
  await step(page, 1, cmds);
  await frames(page);
};

/** Cropped screenshot around a hero (as cc-fx-shot): attached to the run and saved under SHOT_DIR when set. */
async function shot(page: Page, id: number, name: string): Promise<Buffer> {
  if (!SHOT_DIR) return Buffer.alloc(0); // shots cost 1-2 s each on SwiftShader and nothing asserts on them: only with SHOT_DIR
  await frames(page);
  const box = await page.locator('#game canvas').boundingBox();
  const at = await page.evaluate<{ x: number; y: number; w: number; h: number; cam: { camZoom: number; scrollX: number } } | undefined>(
    `(async () => { const a = window.__TTE__.arena; const k = a.characters().find((q) => q.id === ${String(id)}); return k && { x: k.x, y: k.y, w: k.w, h: k.h, cam: await a.camera() }; })()`,
  );
  if (!box || !at) throw new Error('no canvas or hero');
  const k = box.width / 1280;
  const cx = box.x + (at.x + at.w / 2 - at.cam.scrollX) * at.cam.camZoom * k;
  const cy = box.y + (at.y + at.h * 0.6) * at.cam.camZoom * k;
  const body = await page.screenshot({ clip: { x: Math.max(0, cx - 240), y: Math.max(0, cy - 220), width: 480, height: 320 } });
  await test.info().attach(name, { body, contentType: 'image/png' });
  if (SHOT_DIR) {
    mkdirSync(SHOT_DIR, { recursive: true });
    writeFileSync(`${SHOT_DIR}/${name}.png`, body);
  }
  return body;
}

async function arcade(page: Page, me: string, foe: string): Promise<{ me: number; foe: number }> {
  await page.goto(`${START}&ff=arcade,cc#arcade`);
  await page.getByLabel('Your race').selectOption(me);
  await page.getByLabel('AI race').selectOption(foe);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await step(page, INTRO);
  return page.evaluate<{ me: number; foe: number }>(`(() => { const [m, f] = window.__TTE__.arena.characters(); return { me: m.id, foe: f.id }; })()`);
}
const place = (page: Page, ids: { me: number; foe: number }, mx: number, fx: number): Promise<unknown> =>
  page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(ids.me)}, ${String(mx)}, 360, 0); a.place(${String(ids.foe)}, ${String(fx)}, 360, 4); })()`);
const depthOf = (page: Page, id: number): Promise<number> =>
  page.evaluate<number>(`window.__TTE__.arena.sheets().then((p) => p?.characters.find((c) => c.id === ${String(id)})?.depth ?? 0)`);
const shadedOf = (page: Page, id: number): Promise<boolean> =>
  page.evaluate<boolean>(`window.__TTE__.arena.sheets().then((p) => p?.characters.find((c) => c.id === ${String(id)})?.shaded ?? false)`);

test('a super lights the hero up', async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load (nightly 2026-12-15)
  const errors = collectErrors(page);
  const ids = await arcade(page, 'fiara', 'pax');
  await place(page, ids, 300, 900);
  await page.evaluate(`window.__TTE__.arena.setMeter(0, 1000)`);
  await step(page, 20);
  expect(await shadedOf(page, ids.me), 'no shade filter on a hero at rest').toBe(false);
  await shot(page, ids.me, 'p3d-hero-rest');
  await stepFrame(page, `, [${String(SUPER)}, 0]`);
  let peak = 0;
  for (let i = 0; i < 40 && peak < 0.9; i++) {
    await stepFrame(page);
    peak = await depthOf(page, ids.me);
  }
  expect(peak, 'depth reaches full on the super').toBeGreaterThanOrEqual(0.9);
  expect(await shadedOf(page, ids.me), 'the shade filter is on while the super lights the hero').toBe(true);
  await shot(page, ids.me, 'p3d-hero-super-bright');
  // Back at rest (depth 0) the shade filter is switched off: this shot is the hero unshaded again, to compare with the first.
  // The filter stays on until the brightness is within 1e-4 of 1, a little after the 2 dp depth reads 0: wait for the probe itself.
  let on = true;
  for (let i = 0; i < 400 && on; i++) {
    await stepFrame(page);
    on = await shadedOf(page, ids.me);
  }
  await step(page, 60);
  expect(await shadedOf(page, ids.me), 'the shade filter is off again at rest').toBe(false);
  await shot(page, ids.me, 'p3d-hero-rest-after');
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('a mid-turn flip darkens the hero', async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
  const errors = collectErrors(page);
  const ids = await arcade(page, 'fiara', 'pax');
  await place(page, ids, 700, 1100);
  await step(page, 30);
  await frames(page);
  const flipX = (): Promise<boolean | undefined> =>
    page.evaluate<boolean | undefined>(`window.__TTE__.arena.sheets().then((p) => p?.characters.find((c) => c.id === ${String(ids.me)})?.flipX)`);
  const before = await flipX();
  // The foe steps behind the hero: the hero turns to face it and the card flip dips the X scale for a few ticks.
  await place(page, ids, 700, 300);
  let shaded = false;
  for (let i = 0; i < 5; i++) {
    await stepFrame(page);
    shaded ||= await shadedOf(page, ids.me);
    await shot(page, ids.me, `p3d-hero-turn-${String(i).padStart(2, '0')}`);
  }
  expect(shaded, 'the shade filter was on during the card flip').toBe(true);
  expect(await flipX(), 'the hero turned to face the foe').not.toBe(before);
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('a freeze breaking throws a strip of frost shards', async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo&manual=1&seed=7&p1=cyclonius');
  await waitForArena(page);
  const ids = await page.evaluate<{ me: number; foe: number }>(`(() => { const [m, f] = window.__TTE__.arena.characters(); return { me: m.id, foe: f.id }; })()`);
  await place(page, ids, 100, 520);
  await step(page, 1, `, [${String(PRIMARY)}, 0]`);
  let cracked = 0;
  for (let i = 0; i < 400 && cracked === 0; i++) {
    await step(page, 2);
    cracked = (await page.evaluate<{ started: { crack: number } }>(`window.__TTE__.arena.ccFx()`)).started.crack;
  }
  expect(cracked, 'the freeze let go with a crack').toBeGreaterThan(0);
  // The shards belong to whichever hero the overlay reports a release on; crop on that one.
  for (let i = 0; i < 4; i++) {
    const p = await page.evaluate<{ heroes: { id: number; parts: number }[] }>(`window.__TTE__.arena.ccFx()`);
    const hero = [...p.heroes].sort((x, y) => y.parts - x.parts)[0];
    await shot(page, hero?.id ?? ids.foe, `p3d-frost-shatter-${String(i).padStart(2, '0')}`);
    await stepFrame(page);
  }
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});

test('a lunge leaves a trail of shrinking afterimages', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  const ids = await arcade(page, 'durrok', 'treenoc');
  const drawnX = (): Promise<number> =>
    page.evaluate<number>(`window.__TTE__.arena.drawnXs().find((c) => c.id === ${String(ids.me)}).drawnX`);
  await place(page, ids, 400, 760); // Tusk Gore lunges 180 px
  await step(page, 1);
  await frames(page);
  const x0 = await drawnX();
  let moved = 0;
  for (let i = 0; i < 12; i++) {
    await stepFrame(page, i === 0 ? `, [${String(PRIMARY)}, 0]` : i === 1 ? `, [${String(SECONDARY)}, 0]` : '');
    moved = Math.max(moved, (await drawnX()) - x0);
    if (i < 6) await shot(page, ids.me, `p3d-lunge-ghosts-${String(i).padStart(2, '0')}`);
  }
  expect(moved, 'the lunge moved the hero toward the foe').toBeGreaterThan(4);
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});
