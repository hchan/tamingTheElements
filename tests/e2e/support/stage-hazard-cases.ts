import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from '../parity/helpers';
import { frames, waitForArena } from './wait';

// The stage hazard telegraph (stage-selection-hazards), in game on every element stage: the hero of that element calls its
// weather to swap the stage, then the sim steps until the hazard warns. A shot of the warning and of the strike goes to the
// test output dir (HAZARD_OUT keeps them elsewhere) for the grim-look review. Timing, label, direction and chevron counts are Node tests.
const WEATHER = 1 << 14;
const INTRO = 91;
// The first hazard warns HAZARD_FIRST_TICKS (400, pinned in hazard.test.ts) into the fight, so the first 240 of the ticks after the
// 152 above step blind (a frame wait per poll costs about 1 s under SwiftShader); the warning is then polled every half warning
// (25 ticks, earth 50: its warning is 100), which still lands inside it, and the shots are taken half way in as before.
const BLIND = 240;

interface Marker {
  kind: number;
  phase: 'warn' | 'active';
  w: number;
  h: number;
  dir: number;
  alpha: number;
  chevrons: number;
  label: string;
}

const hazard = async (page: Page): Promise<Marker | undefined> => {
  await frames(page);
  return (await page.evaluate<readonly Marker[] | undefined>('window.__TTE__.arena.hazard()'))?.[0];
};

/** Starts `hero` against an idle Pax, swaps to the hero's element stage, then steps until that stage's hazard warns. */
async function toWarning(page: Page, hero: string, stage: number): Promise<Marker> {
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption(hero);
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
  await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
  await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
  await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
  await frames(page);
  expect(
    await page.evaluate<{ stage: number } | undefined>('window.__TTE__.arena.terrain()'),
  ).toMatchObject({ stage });
  await page.evaluate(`window.__TTE__.arena.step(${String(BLIND)}, [0, 0])`);
  for (let i = 0; i < 40; i++) {
    const m = await hazard(page);
    if (m?.kind === stage && m.phase === 'warn') return m;
    await page.evaluate(`window.__TTE__.arena.step(${String(stage === 3 ? 50 : 25)}, [0, 0])`);
  }
  throw new Error(`no ${String(stage)} hazard warning`);
}

/** One element stage's telegraph test body (the test( calls live in stage-hazards.spec.ts and stage-hazards-rest.spec.ts). */
export async function stageHazardCase(page: Page, element: string, hero: string, stage: number): Promise<void> {
      test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
      const errors = collectErrors(page);
      const out = process.env.HAZARD_OUT;
      const snap = async (name: string): Promise<void> => {
        if (!out) return; // screenshots only for the grim-look review (HAZARD_OUT); the nightly keeps the assertions (trim 2026-12-20, e2e-trim-heavy-batch2-1220)
        await frames(page);
        const path = `${out}/hazard-${element}-${name}.png`;
        expect((await page.locator('#game canvas').screenshot({ path })).length).toBeGreaterThan(
          2000,
        );
      };
      const warn = await toWarning(page, hero, stage);
      // Label, direction, chevron counts and box size are pinned in Node (hazard-view.test.ts, hazard-marks.test.ts, hazard.test.ts).
      expect(warn.kind).toBe(stage);
      // Half way into the warning, so the outline has firmed up for the shot.
      await page.evaluate(`window.__TTE__.arena.step(${String(stage === 3 ? 50 : 25)}, [0, 0])`); // the earth warning is 100 ticks, the rest 50
      await snap('warn');
      let active: Marker | undefined;
      for (let i = 0; i < 12 && active?.phase !== 'active'; i++) {
        await page.evaluate('window.__TTE__.arena.step(5, [0, 0])');
        active = await hazard(page);
      }
      expect(active).toMatchObject({ kind: stage, phase: 'active', label: '' });
      await snap('strike');
      // The screen-reader twin of the warning (r20): the throttled announcer's polite region names the hazard.
      await expect(page.locator('#liveRegion')).toHaveText(/ (warning|shift)$/);
      expect(errors).toEqual([]);
}
