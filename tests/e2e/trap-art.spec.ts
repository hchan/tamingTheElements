import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { runsToday, utcDay } from './support/day-subset';
import { waitForArena } from './support/wait';

// Distinct per-kind trap art (view only): each of the four trap kinds is laid by a hero of its element, drawn arming and armed,
// and checked headless. No page errors, kind and label as expected.

const INTRO = 91;
const HEROES: readonly [race: string, kind: number][] = [['sindarosa', 3], ['curomo', 2], ['cyclonius', 4]];

// The World Tour decal test and the Ember Moth test run every day; the three hero cases and the two wall cases rotate by UTC day (3 slots,
// so each runs at least every 3 days). TTE_E2E_TRAP_ART_FULL=1 (weekly rest run) or any SHOT_DIR run runs them all (e2e-trap-art-trim-1223b).
const FULL = process.env['TTE_E2E_TRAP_ART_FULL'] === '1' || (process.env['SHOT_DIR'] ?? '') !== '';
const day = utcDay(Date.now());
const rotates = (i: number): boolean => runsToday(i, { day, slots: 3, full: FULL });

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

// The same decals in a World Tour fight (Arcade ruleset): the lead hero lays two traps.
test('trap art: World Tour fight shows the lead hero traps as ground decals', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('curomo');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('fiara');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await page.getByRole('button', { name: 'Fight' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  const gotIt = page.getByRole('button', { name: 'Got it' });
  if (await gotIt.isVisible()) await gotIt.click();
  for (const x of [520, 760]) {
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(x)}, 560, 0); a.place(foe.id, 1700, 360, 4); })()`);
    await page.keyboard.down('KeyZ');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('KeyZ');
    await page.evaluate(`window.__TTE__.arena.stepLive(60)`);
  }
  await frames(page);
  const laid = await page.evaluate<readonly { kind: number }[] | undefined>(`window.__TTE__.arena.traps()`);
  expect(laid?.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

for (const [i, [race, kind]] of HEROES.entries()) {
  if (!rotates(i)) continue;
  test(`trap art: ${race} lays kind ${String(kind)}, arming then armed`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(race);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 700, 360, 0); a.place(foe.id, 1700, 360, 4); })()`);
    const gotIt = page.getByRole('button', { name: 'Got it' });
    if (await gotIt.isVisible()) await gotIt.click();
    await page.keyboard.down('KeyZ');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('KeyZ');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me] = a.characters(); a.place(me.id, 520, 560, 0); })()`);
    await page.evaluate(`window.__TTE__.arena.stepLive(14)`);
    await frames(page);
    const arming = await page.evaluate<readonly { kind: number; label: string }[] | undefined>(`window.__TTE__.arena.traps()`);
    expect(arming?.[0]?.kind).toBe(kind);
    expect(arming?.[0]?.label).toContain('arming');
    await page.evaluate(`window.__TTE__.arena.stepLive(30)`);
    await frames(page);
    const armed = await page.evaluate<readonly { kind: number; label: string }[] | undefined>(`window.__TTE__.arena.traps()`);
    expect(armed?.[0]?.label).not.toContain('arming');
    expect(errors).toEqual([]);
  });
}

// The Ember Moth (kind 5, withSummons demo flag) is drawn by its own painter, arming then armed.
test('trap art: the Ember Moth is laid and drawn with ?ff=summons, arming then armed', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arenaDemo,arcade,summons&hero=fiara&seed=7`);
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 700, 360, 0); a.place(foe.id, 1700, 360, 4); })()`);
  const gotIt = page.getByRole('button', { name: 'Got it' });
  if (await gotIt.isVisible()) await gotIt.click();
  await page.keyboard.down('KeyZ');
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('KeyZ');
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me] = a.characters(); a.place(me.id, 520, 560, 0); })()`);
  await page.evaluate(`window.__TTE__.arena.stepLive(14)`);
  await frames(page);
  const arming = await page.evaluate<readonly { kind: number; label: string }[] | undefined>(`window.__TTE__.arena.traps()`);
  expect(arming?.[0]?.kind).toBe(5);
  await page.evaluate(`window.__TTE__.arena.stepLive(30)`);
  await frames(page);
  const armed = await page.evaluate<readonly { kind: number; label: string }[] | undefined>(`window.__TTE__.arena.traps()`);
  expect(armed?.[0]?.kind).toBe(5);
  expect(errors).toEqual([]);
});

// At a side wall the decal, range ring and arming label must stay on screen (the sim clamps the box to 0..1920).
// Long gate (no @smoke tag): visual edge case, about 15 s each.
for (const [j, side] of (['left', 'right'] as const).entries()) {
  if (!rotates(HEROES.length + j)) continue;
  test(`trap art: a trap laid against the ${side} wall is not cut off`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    const gotIt = page.getByRole('button', { name: 'Got it' });
    if (await gotIt.isVisible()) await gotIt.click();
    const meX = side === 'left' ? 40 : 1800;
    const foeX = side === 'left' ? 0 : 1860; // on the wall side, so the auto-face aims the trap at the wall; moved away right after the cast
    const face = side === 'left' ? 4 : 0;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(meX)}, 380, ${String(face)}); a.place(foe.id, ${String(foeX)}, 380, ${String(face)}); })()`);
    await page.keyboard.down('KeyZ');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('KeyZ');
    // Heroes step aside right after the cast (off the trap, open-arena side, different rows) so no foe attack or hero body covers the decal, ring or label.
    const asideX = side === 'left' ? 330 : 1590;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(asideX)}, 560, ${String(face)}); a.place(foe.id, ${String(side === 'left' ? 520 : 1400)}, 240, ${String(face)}); })()`);
    await page.evaluate(`window.__TTE__.arena.stepLive(14)`);
    await frames(page);
    type Laid = readonly { x: number; label: string; drawnL: number; drawnR: number }[] | undefined;
    const arming = await page.evaluate<Laid>(`window.__TTE__.arena.traps()`);
    expect(arming?.[0]?.x).toBe(side === 'left' ? 0 : 1920 - 56); // the box is clamped against the wall
    expect(arming?.[0]?.label).toContain('arming');
    expect.soft(arming?.[0]?.drawnL).toBeGreaterThanOrEqual(0);
    expect.soft(arming?.[0]?.drawnR).toBeLessThanOrEqual(1920);
    await page.evaluate(`window.__TTE__.arena.stepLive(30)`);
    await frames(page);
    const armed = await page.evaluate<Laid>(`window.__TTE__.arena.traps()`);
    expect(armed?.[0]?.label).not.toContain('arming');
    expect.soft(armed?.[0]?.drawnL).toBeGreaterThanOrEqual(0);
    expect.soft(armed?.[0]?.drawnR).toBeLessThanOrEqual(1920);
    expect(errors).toEqual([]);
  });
}
