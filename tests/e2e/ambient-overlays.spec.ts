import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// Ambient sky overlays (weather-d2-overlays-view, view only): the fire stage's non-clear ambient states run their particle layers on a real
// Phaser page. The other stages, the lightning gate and reduced motion are unit-tested (src/game/fx/ambient-weather-wiring.test.ts,
// ambient-overlays-view.test.ts, ambient-overlays.test.ts; e2e-trophy-c5-batch-1223). Set
// SHOT_DIR=<dir> to save ambient-<element>-<state>.png there for a visual check. Page code is passed as strings.

const INTRO = 91;
const SHOT_DIR = process.env['SHOT_DIR'];
const CASES: ReadonlyArray<readonly [string, string, readonly string[]]> = [
  ['fire', 'lavax', ['heatHaze', 'ashFall']],
  ['water', 'curomo', ['rain', 'storm', 'fog']],
  ['earth', 'rokcore', ['dust', 'sandstorm']],
  ['air', 'cyclonius', ['wind', 'lightning']],
];
interface Overlay { state: string; emitters: number; particles: number; flashes: number; refused: number; flash: number }

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [0, 0])`);
const overlay = (page: Page, state?: string): Promise<Overlay | undefined> =>
  page.evaluate<Overlay | undefined>(`window.__TTE__.arena.ambientOverlay(${state === undefined ? '' : JSON.stringify(state)})`);
const shot = async (page: Page, name: string): Promise<void> => {
  if (!SHOT_DIR) return;
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOT_DIR}/ambient-${name}.png` });
};

async function open(page: Page, hero: string): Promise<void> {
  await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${hero}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await waitFor(page, 'ambient overlay view mounted', `window.__TTE__.arena.ambientOverlay().then((s) => s !== undefined)`);
  await step(page, INTRO);
}

test.describe('ambient overlays', () => {
  test.use({ reducedMotion: 'no-preference' });
  for (const [element, hero, states] of CASES.slice(0, 1)) {
    test(`${element} stage: each ambient state runs its layers`, async ({ page }) => {
      test.setTimeout(200_000); // one stage (fire) of the four: measured 40-66 s each on the PC (SwiftShader) before the trim
      const errors = collectErrors(page);
      await open(page, hero);
      expect(await overlay(page)).toMatchObject({ state: 'clear', emitters: 0 });
      for (const state of states) {
        await overlay(page, state);
        await step(page, 20);
        await framesN(page, 20);
        const s = await overlay(page);
        expect(s?.state).toBe(state);
        expect(s?.emitters).toBeGreaterThan(1);
        expect(s?.particles, `${state} particles alive`).toBeGreaterThan(3);
        await shot(page, `${element}-${state}`);
      }
      await overlay(page, 'clear');
      expect(await overlay(page)).toMatchObject({ emitters: 0 });
      expect(errors).toEqual([]);
    });
  }
});
