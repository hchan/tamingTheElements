import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// QA r89 P3: a long exchange must not pile damage numbers into an unreadable stack. Shots go to $SHOT_DIR when set.
const shotDir = process.env['SHOT_DIR'];
const PRIMARY = 16;
const SECONDARY = 32;
const INTRO = 91;
/** ArcadeHudModel keeps at most NUMBERS_PER_FIGHTER (4) numbers live per fighter; two fighters. */
const MAX_LIVE = 4 * 2;

test.use({ viewport: { width: 1280, height: 720 } });

test('long exchange: live damage numbers stay capped and the fight stays readable', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await page.evaluate(`(() => {
    const a = window.__TTE__.arena;
    a.step(${String(INTRO)});
    const [me, foe] = a.characters();
    a.place(me.id, 700, 380, 0);
    a.place(foe.id, 780, 380, 4);
  })()`);
  let peak = 0;
  let peakPops = 0;
  let shotAt = 0;
  let shot = false;
  for (let t = 0; t < 900; t += 2) {
    const cmd = t % 40 < 20 ? PRIMARY : SECONDARY;
    await page.evaluate(`window.__TTE__.arena.step(2, [${String(cmd)}, 0])`);
    // keep both alive and in reach so the exchange runs long
    await page.evaluate(`(() => { const a = window.__TTE__.arena; for (const c of a.characters()) a.place(c.id, c.id === a.characters()[0].id ? 700 : 780, 380, c.id === a.characters()[0].id ? 0 : 4); })()`);
    // Plain hits show white damage pops (shockFx().pops), scaled / counter hits show HUD numbers (fx().numbers): the pile is both.
    const hudN = await page.evaluate<number>(`window.__TTE__.arena.fx().numbers.length`);
    const popN = await page.evaluate<number>(`window.__TTE__.arena.shockFx().then((s) => (s ? s.pops : 0))`);
    peakPops = Math.max(peakPops, popN);
    expect(popN).toBeLessThanOrEqual(MAX_LIVE);
    const n = hudN;
    expect(n).toBeLessThanOrEqual(MAX_LIVE);
    if (n > peak) {
      peak = n;
      shotAt = t;
    }
    if (popN >= 2 && !shot) {
      await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
      const png = await page.screenshot();
      await test.info().attach('damage-numbers-mid-fight', { body: png, contentType: 'image/png' });
      if (shotDir) await page.screenshot({ path: `${shotDir}/damage-numbers-mid-fight.png` });
      shot = true;
    }
  }
  if (!shot) {
    const png = await page.screenshot();
    await test.info().attach('damage-numbers-end', { body: png, contentType: 'image/png' });
    if (shotDir) await page.screenshot({ path: `${shotDir}/damage-numbers-end.png` });
  }
  const hp = await page.evaluate<number[]>(`window.__TTE__.arena.characters().map((c) => c.hp)`);
  console.log(`hp after=${hp.join(',')}`);
  console.log(`damage-number peak HUD numbers=${String(peak)} pops=${String(peakPops)} at tick offset ${String(shotAt)}`);
  expect(errors).toEqual([]);
});
