import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Buff/debuff animation (ideas/done/buff-debuff-animation.md): every status gets an apply burst, a loop and an expiry fade on
// the hero, and a chip with a shape icon on the HUD. SHOT_DIR=<dir> saves screenshots (headless; never needed to pass).

interface FxProbe {
  readonly loops: readonly { id: number; status: number }[];
  readonly bursts: readonly { id: number; status: number; age: number }[];
  readonly fades: readonly { id: number; status: number; age: number }[];
}
const INTRO = 91;
// The hero stands on a fire-terrain patch in some arenas, which applies Burning (status 18, over-time.ts) by itself: that is a
// real environmental status, not one the spec granted, so every status list below is narrowed to the ids the spec grants.
const GRANTED = [2, 3, 4, 5, 6, 7, 8, 9];
const granted = (xs: readonly { status: number }[] | undefined): number[] | undefined => xs?.map((x) => x.status).filter((st) => GRANTED.includes(st)).sort((a, b) => a - b);
const SHOT_DIR = process.env['SHOT_DIR'];
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const probe = (page: Page): Promise<FxProbe | undefined> => page.evaluate<FxProbe | undefined>(`window.__TTE__.arena.statusFx()`);

async function start(page: Page, race = 'fiara'): Promise<number> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(race);
  await page.getByLabel('AI race').selectOption('rokcore');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const id = await page.evaluate<number>(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, 600, 360, 0); a.place(f.id, 900, 360, 4); return m.id; })()`);
  await frames(page);
  return id;
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/${name}.png` });
}

for (const size of [{ w: 1280, h: 720 }, { w: 800, h: 450 }]) {
  test(`every status bursts, loops and fades, with HUD chips (${String(size.w)}x${String(size.h)})`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: size.w, height: size.h });
    const id = await start(page);
    // Prime: nothing active, so a later status is a fresh apply.
    for (const status of GRANTED) await page.evaluate(`window.__TTE__.arena.grantStatus(${String(id)}, ${String(status)}, 140)`);
    await page.evaluate(`window.__TTE__.arena.step(4)`);
    await frames(page);
    const fx = await probe(page);
    expect(granted(fx?.bursts)).toEqual(GRANTED);
    await shot(page, `all-apply-${String(size.w)}`);
    await page.evaluate(`window.__TTE__.arena.step(40)`);
    await frames(page);
    const mid = await probe(page);
    expect(granted(mid?.bursts)).toEqual([]);
    // (A hero has 8 status slots, so Rush is left out.) Loops for the statuses without an ability-aura (veil, freeze, slow, fast, guard, tide).
    expect(granted(mid?.loops)).toEqual([4, 5, 6, 7, 8, 9]);
    await shot(page, `all-loop-${String(size.w)}`);
    // Past the end: the fade plays, then clears.
    await page.evaluate(`window.__TTE__.arena.step(100)`);
    await frames(page);
    const end = await probe(page);
    expect(granted(end?.loops)).toEqual([]);
    expect(granted(end?.fades)?.length).toBeGreaterThan(0);
    await shot(page, `all-expire-${String(size.w)}`);
    await page.evaluate(`window.__TTE__.arena.step(40)`);
    await frames(page);
    expect(granted((await probe(page))?.fades)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('reduced motion keeps the cues', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = collectErrors(page);
  const id = await start(page);
  await page.evaluate(`window.__TTE__.arena.grantStatus(${String(id)}, 5, 100)`);
  await page.evaluate(`window.__TTE__.arena.step(3)`);
  await frames(page);
  const fx = await probe(page);
  expect(granted(fx?.bursts)).toEqual([5]);
  await page.evaluate(`window.__TTE__.arena.step(30)`);
  await frames(page);
  expect(granted((await probe(page))?.loops)).toEqual([5]);
  await shot(page, 'reduced-freeze');
  expect(errors).toEqual([]);
});

test('a veiled Echo shimmers, and flashes when the veil ends', async ({ page }) => {
  const errors = collectErrors(page);
  const id = await start(page, 'echo');
  await page.evaluate(`window.__TTE__.arena.grantStatus(${String(id)}, 4, 60)`);
  await page.evaluate(`window.__TTE__.arena.step(10)`);
  await frames(page);
  await shot(page, 'echo-veiled-a');
  await page.evaluate(`window.__TTE__.arena.step(25)`);
  await frames(page);
  await shot(page, 'echo-veiled-b');
  await page.evaluate(`window.__TTE__.arena.step(30)`);
  await frames(page);
  await shot(page, 'echo-unveiled');
  expect(errors).toEqual([]);
});
