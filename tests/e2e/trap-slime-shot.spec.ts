import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Real-game shots of Ishimi's Bloat Slime (slot 3 trap, Arcade, live since SIM_VERSION 158): arming, armed (idle), and burst after a foe touches it.
// Long gate (no @smoke tag): visual, about 40-60 s on the PC (test.slow).

const INTRO = 91;
type Laid = readonly { kind: number; x: number; label: string }[] | undefined;
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);

test('trap art: Ishimi Bloat Slime arming, armed, then burst on a foe', async ({ page }, info) => {
  // Measured 2026-12-12 on the PC: the run takes 55 s to over 60 s (stepLive plus four full-canvas shots under SwiftShader), so the default 60 s timeout cut it off on the last shot.
  test.slow();
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('ishimi');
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
  const arming = await page.evaluate<Laid>(`window.__TTE__.arena.traps()`);
  info.annotations.push({ type: 'arming', description: JSON.stringify(arming) });
  expect(arming?.[0]?.label).toContain('arming');
  await page.locator('#game canvas').screenshot({ path: info.outputPath('slime-arming.png') });
  await page.evaluate(`window.__TTE__.arena.stepLive(60)`);
  await frames(page);
  const armed = await page.evaluate<Laid>(`window.__TTE__.arena.traps()`);
  info.annotations.push({ type: 'armed', description: JSON.stringify(armed) });
  expect(armed?.[0]?.label).not.toContain('arming');
  await page.locator('#game canvas').screenshot({ path: info.outputPath('slime-armed.png') });
  // The foe steps onto the slime: it bursts.
  const x = armed?.[0]?.x ?? 700;
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(Math.max(0, x - 300))}, 560, 0); a.place(foe.id, ${String(x)}, 360, 4); })()`);
  await page.evaluate(`window.__TTE__.arena.stepLive(6)`);
  await frames(page);
  info.annotations.push({ type: 'burst', description: JSON.stringify(await page.evaluate<Laid>(`window.__TTE__.arena.traps()`)) });
  await page.locator('#game canvas').screenshot({ path: info.outputPath('slime-burst.png') });
  await page.evaluate(`window.__TTE__.arena.stepLive(20)`);
  await frames(page);
  await page.locator('#game canvas').screenshot({ path: info.outputPath('slime-sticky.png') });
  // Floor life is 60 ticks: still painted about 45 ticks after the burst.
  await page.evaluate(`window.__TTE__.arena.stepLive(20)`);
  await frames(page);
  await page.locator('#game canvas').screenshot({ path: info.outputPath('slime-sticky-late.png') });
  expect(errors).toEqual([]);
});
