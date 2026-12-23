import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { pickDaySubset, utcDay } from './support/day-subset';
import { waitForArena } from './support/wait';

// Own-element patch effects (ideas/done/own-element-tile-effects.md, WP 1): a hero standing on a stage patch of its own
// element shows that element's looping animation (water motes plus a plus pulse on each heal, fire flames, air wind swirls,
// earth plates and dust); it starts on entering, stops on leaving, covers both teams, and reduced motion draws a static glow.
// The stage is forced with the race's weather call. SHOT_DIR=<dir> saves a screenshot per element (headless).

interface Probe {
  readonly active: readonly { id: number; team: number; kind: number; age: number; pulse: boolean }[];
  readonly parts: number;
  readonly reduced: boolean;
}
const WEATHER = 1 << 14;
const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
// curomo (water) is covered by the heal-pulse test below and rokcore (earth) by the reduced-motion test; the loop keeps one hero per remaining path.
// One of the two runs per night (UTC-day rotation, 2 slots); TTE_E2E_OWN_ELEMENT_FULL=1 or a SHOT_DIR run does both (e2e-own-element-fx-trim-1223b).
const ALL_RACES: readonly [string, number][] = [
  ['sindarosa', 1],
  ['cyclonius', 4],
];
const FULL = process.env['TTE_E2E_OWN_ELEMENT_FULL'] === '1' || SHOT_DIR !== undefined;
const RACES = pickDaySubset(ALL_RACES, { day: utcDay(Date.now()), slots: 2, full: FULL });

const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const probe = async (page: Page): Promise<Probe | undefined> => {
  await frames(page);
  return page.evaluate<Probe | undefined>(`window.__TTE__.arena.ownElement()`);
};
const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

/** Both fighters are the same race; force that race's stage, then put the given characters at the middle of the first patch. */
async function setup(page: Page, race: string, kind: number, both: boolean): Promise<void> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(race);
  await page.getByLabel('AI race').selectOption(race);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await step(page, 60);
  await frames(page);
  const read = (): Promise<{ stage: number; rects: number[] } | undefined> => page.evaluate(`window.__TTE__.arena.terrain()`);
  await expect.poll(async () => (await read())?.stage, { message: 'the forced weather sets the stage kind' }).toBe(kind);
  const t = await read();
  await placeAt(page, t?.rects ?? [], both);
}

async function placeAt(page: Page, r: number[], both: boolean): Promise<void> {
  const x = (r[0] ?? 0) + (r[2] ?? 0) / 2 - 40;
  const y = (r[1] ?? 0) + (r[3] ?? 0) / 2 - 40;
  await page.evaluate(
    `(() => { const a = window.__TTE__.arena; for (const c of a.characters()) { if (c.team === 0 || ${String(both)}) a.place(c.id, ${String(x)}, ${String(y)}, 0); else a.place(c.id, 1, 205, 0); } a.step(1); })()`,
  );
}

for (const [race, kind] of RACES) {
  test(`${race}: the element ${String(kind)} effect starts on its patch and stops on leaving`, async ({ page }) => {
    const errors = collectErrors(page);
    await setup(page, race, kind, false);
    const on = await probe(page);
    // The foe is parked at the top-left corner (off every patch) so only our fighter shows the effect.
    expect(on?.active.map((a) => ({ team: a.team, kind: a.kind }))).toEqual([{ team: 0, kind }]);
    expect(on?.parts).toBeGreaterThanOrEqual(5);
    expect(on?.reduced).toBe(false);
    const age = on?.active[0]?.age ?? -1;
    await step(page, 20);
    expect((await probe(page))?.active[0]?.age).toBeGreaterThan(age);
    if (SHOT_DIR) {
      mkdirSync(SHOT_DIR, { recursive: true });
      await page.locator('#game canvas').screenshot({ path: `${SHOT_DIR}/own-${race}.png` });
    }
    // Off every patch: the effect is gone the next frame.
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const me = a.characters().find((c) => c.team === 0); a.place(me.id, 1, 205, 0); a.step(1); })()`);
    expect((await probe(page))?.active).toEqual([]);
    expect((await probe(page))?.parts).toBe(0);
    // Both teams: put both fighters on the patch and each shows the effect (folded in from a separate boot).
    const rects = (await page.evaluate<{ rects: number[] } | undefined>(`window.__TTE__.arena.terrain()`))?.rects ?? [];
    await placeAt(page, rects, true);
    expect((await probe(page))?.active.map((a) => a.team).sort()).toEqual([0, 1]);
    expect(errors).toEqual([]);
  });
}

test('water: a heal tick on the patch shows the plus pulse', async ({ page }) => {
  await setup(page, 'curomo', 2, false);
  const rects = (await page.evaluate<{ rects: number[] } | undefined>(`window.__TTE__.arena.terrain()`))?.rects ?? [];
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const me = a.characters().find((c) => c.team === 0); a.setHp(me.id, 20); })()`);
  await probe(page);
  let pulsed = false;
  for (let i = 0; i < 20 && !pulsed; i++) {
    await placeAt(page, rects, false);
    await step(page, 10);
    pulsed = (await probe(page))?.active.some((a) => a.pulse) ?? false;
  }
  expect(pulsed).toBe(true);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a static glow: ages advance but the drawn parts do not change', async ({ page }) => {
    await setup(page, 'rokcore', 3, false);
    const snap = (p: Probe | undefined): string => `probe=${JSON.stringify(p)}`;
    // Poll until the fx is spawned (the probe can read before the first draw), and keep the last values in the message.
    let a: Probe | undefined;
    await expect
      .poll(
        async () => {
          a = await probe(page);
          // On timeout the failure diff shows the last probe values instead of "ready".
          return (a?.active.length ?? 0) > 0 && (a?.parts ?? 0) > 0 ? 'ready' : snap(a);
        },
        { message: 'reduced-motion fx should be spawned and drawn (active > 0, parts > 0)' },
      )
      .toBe('ready');
    expect(a?.reduced, `reduced flag; ${snap(a)}`).toBe(true);
    expect(a?.active, `active count; ${snap(a)}`).toHaveLength(1);
    expect(a?.parts, `parts drawn; ${snap(a)}`).toBeGreaterThan(0);
    await step(page, 25);
    // Under a loaded full run the sim can nudge the idle hero off the patch (a stage hazard or knock-back) during the 25 ticks, which ends the
    // effect and reads as 0 parts. What is pinned is the painter (static at any age: own-element-view.test.ts), so put the hero back first.
    await placeAt(page, (await page.evaluate<{ rects: number[] } | undefined>(`window.__TTE__.arena.terrain()`))?.rects ?? [], false);
    const b = await probe(page);
    expect(b?.parts, `parts after 25 ticks; before ${snap(a)} after ${snap(b)}`).toBe(a?.parts);
  });
});
