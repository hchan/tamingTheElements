import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// Ambient weather overlays on the element stages (follow-up to weather-haze-shot-check, view only): each hero calls its own
// weather (setWeatherCharge + weather command) so the stage swaps to that element's floor, then every overlay state is
// shot there. Set SHOT_DIR=<dir> to save ambient-stage-<element>-<state>.png. Long gate: visual, shots only.
const WEATHER = 1 << 14;
const STATES = ['heatHaze', 'fog', 'sandstorm', 'ashFall', 'rain', 'storm'] as const;
const CASES: ReadonlyArray<readonly [string, string, number]> = [['fire', 'sindarosa', 1], ['water', 'curomo', 2], ['earth', 'rokcore', 3], ['air', 'echo', 4]];
const SHOT_DIR = process.env['SHOT_DIR'];

const step = (page: Page, n: number, cmd = 0): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(cmd)}, 0])`);
const overlay = (page: Page, state?: string): Promise<{ state: string; particles: number } | undefined> =>
  page.evaluate(`window.__TTE__.arena.ambientOverlay(${state === undefined ? '' : JSON.stringify(state)})`);

for (const [element, hero, stage] of CASES) {
  test.describe(`ambient overlays on the ${element} stage`, () => {
    test.use({ reducedMotion: 'no-preference' });
    test(`${element} stage: every weather overlay draws`, async ({ page }) => {
      test.setTimeout(300_000); // measured 70-90 s on the PC (SwiftShader), 3x headroom
      const errors = collectErrors(page);
      await page.goto(`/?ff=arenaDemo,arcade&manual=1&seed=7&p1=${hero}`);
      await page.locator('#game canvas').waitFor();
      await waitForArena(page);
      await waitFor(page, 'ambient overlay view mounted', `window.__TTE__.arena.ambientOverlay().then((s) => s !== undefined)`);
      await step(page, 91);
      const terrain = (): Promise<{ stage: number; backdrop: string } | undefined> => page.evaluate('window.__TTE__.arena.terrain()');
      // The terrain view repaints on the next frame, not inside step(): read it only after a frame has drawn.
      const seen = async (): Promise<{ stage: number; backdrop: string } | undefined> => {
        await framesN(page, 3);
        return terrain();
      };
      for (let i = 0; i < 4 && (await seen())?.stage !== stage; i++) {
        await page.evaluate(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
        await step(page, 1, WEATHER);
        await step(page, 150);
      }
      await expect.poll(seen, { message: `${element} stage settles` }).toMatchObject({ stage, backdrop: element });
      for (const state of STATES) {
        await overlay(page, state);
        await step(page, 20);
        await framesN(page, 10);
        const s = await overlay(page);
        expect(s?.state).toBe(state);
        if (SHOT_DIR) {
          mkdirSync(SHOT_DIR, { recursive: true });
          await page.screenshot({ path: `${SHOT_DIR}/ambient-stage-${element}-${state}.png` });
        }
      }
      expect(errors).toEqual([]);
    });
  });
}
