import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { waitForArena } from './support/wait';

// Turn-flip squash (turn-flip-squash): when a hero's mirror state changes its drawn X scale dips to 0.2 and is back to 1 after 90 ms.
// The flip runs on the render clock (wall frames, PoseClock.animMs), so the spec ticks the sim one step per frame and samples the
// drawn box width (sheets probe) every frame; it asserts the dip, the recovery, and screenshots the narrowest frame.
const SHOT_DIR = process.env['SHOT_DIR'];

test('turn flip squashes the hero mid-flip and restores it after 90 ms', async ({ page }, info) => {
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
  const widths: number[] = [];
  let narrowest = base;
  const dir = SHOT_DIR ?? info.outputDir;
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < 40; i++) {
    await page.evaluate('window.__TTE__.arena.stepLive(1)');
    await frame();
    const w = await width();
    widths.push(w);
    if (w < narrowest) {
      narrowest = w;
      await page.locator('#game canvas').screenshot({ path: `${dir}/turn-flip-narrowest.png` });
    }
  }
  expect(narrowest, `widths ${widths.join(',')}`).toBeLessThan(base * 0.6);
  // Well past 90 ms (40 frames): the scale is exactly 1 again, so the box is back to full width.
  expect(Math.abs((widths[widths.length - 1] ?? Number.NaN) - base), `widths ${widths.join(',')}`).toBeLessThan(base * 0.15);
  await page.locator('#game canvas').screenshot({ path: `${dir}/turn-flip-after.png` });
});
