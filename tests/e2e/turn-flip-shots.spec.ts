import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Turn-flip squash (turn-flip-squash): when a hero's mirror state changes its drawn X scale dips to 0.2 and is back to 1 after 90 ms.
// The flip runs on the render clock (wall frames, PoseClock.animMs), so the spec ticks the sim one step per frame and samples the
// drawn box width (sheets probe) every frame; it asserts the dip, the recovery, and screenshots the narrowest frame.
const SHOT_DIR = process.env['SHOT_DIR'];

// Each sampled step costs about 0.8 s on the PC (SwiftShader), so sampling stops as soon as the flip has dipped and recovered.
test('turn flip squashes the hero mid-flip and restores it after 90 ms', async ({ page }, info) => {
  // Every step waits two real frames; the spec takes 28 s on a quiet PC but passed the 60 s default in the full nightly run
  // (job 20261212-101447-full-c1ba55 timed out in the settle loop's frame wait, turn-flip-shots-red), so give it the usual slow budget.
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto('/?manual=1&seed=7&hero=fiara&foe=brazgor');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate('window.__TTE__.arena.step(260)');
  await page.evaluate(`document.querySelector('.firstRunDone')?.click()`);
  const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
  const me = chars.find((c) => c.team === 0);
  const them = chars.find((c) => c.team === 1);
  const frame = (): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const width = async (): Promise<number> => {
    const s = await page.evaluate<{ characters: { id: number; boxL: number; boxR: number }[] } | undefined>('window.__TTE__.arena.sheets()');
    const r = s?.characters.find((c) => c.id === me?.id);
    return r ? r.boxR - r.boxL : Number.NaN;
  };
  // Foe on the right: the hero faces right. Settle a while so any spawn flip is over.
  await page.evaluate(`window.__TTE__.arena.place(${String(me?.id)}, 800, 300, 0); window.__TTE__.arena.place(${String(them?.id)}, 1000, 300, 0)`);
  for (let i = 0; i < 12; i++) {
    await page.evaluate('window.__TTE__.arena.stepLive(1)');
    await frame();
  }
  const base = await width();
  expect(base).toBeGreaterThan(20);

  // Hop the foe to the hero's left: the hero turns around.
  await page.evaluate(`window.__TTE__.arena.place(${String(them?.id)}, 400, 300, 0)`);
  const dir = SHOT_DIR ?? info.outputDir;
  mkdirSync(dir, { recursive: true });
  // Sample entirely in-page: a Playwright screenshot costs about 11 s on the PC, and the pose clock jumps 100 ms after a stall,
  // which would skip the 90 ms window. No wall-clock work between steps.
  const sample = (stopBelow: number, recoverAbove = Infinity): Promise<number[]> =>
    page.evaluate(
      `(async () => {
        const out = []; let dipped = false;
        for (let i = 0; i < 40; i++) {
          window.__TTE__.arena.stepLive(1);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const s = await window.__TTE__.arena.sheets();
          const r = s && s.characters.find((c) => c.id === ${String(me?.id)});
          const w = r ? r.boxR - r.boxL : NaN;
          out.push(w);
          if (w < ${String(stopBelow)}) break;
          if (w < ${String(base * 0.6)}) dipped = true;
          else if (dipped && w > ${String(recoverAbove)}) break;
        }
        return out;
      })()`,
    );
  const widths = await sample(-1, base * 0.85);
  const narrowest = Math.min(base, ...widths);
  expect(narrowest, `widths ${widths.join(',')}`).toBeLessThan(base * 0.6);
  // Recovered (sampling stops once it is back): the scale is exactly 1 again, so the box is back to full width.
  expect(Math.abs((widths[widths.length - 1] ?? Number.NaN) - base), `widths ${widths.join(',')}`).toBeLessThan(base * 0.15);
  // No screenshot before this point: after one, the page's frames crawl on the PC (the sampling hung past the test timeout).
  // Turn back and stop on the first narrow frame: the sim then stalls, the pose clock freezes, and the shot shows the squash.
  await page.evaluate(`window.__TTE__.arena.place(${String(them?.id)}, 1000, 300, 0)`);
  const caught = await sample(base * 0.6);
  expect(caught[caught.length - 1] ?? Number.NaN, `widths ${caught.join(',')}`).toBeLessThan(base * 0.6);
  await page.locator('#game canvas').screenshot({ path: `${dir}/turn-flip-narrowest.png` });
  expect(errors).toEqual([]);
});
