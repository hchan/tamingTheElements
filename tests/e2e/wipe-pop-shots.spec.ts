import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// Owed real-game screenshots (long gate: visual, about 30 s): (1) the 200 ms picker wipe (pickerWipe on #arcadePick .heroGrid) frozen at
// 100 ms, (2) the Arcade combo counter at its milestone pop peak. SHOT_DIR=<dir> saves the PNGs there, else the test output.
const SHOT_DIR = process.env['SHOT_DIR'];
const CHARGE = 1 << 15;
const CYCLE = [16 | 32, 16 | (1 << 10), 16 | (1 << 6)];
const VIEW = { width: 1280, height: 720 };

async function save(page: Page, info: TestInfo, name: string, full: boolean): Promise<void> {
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
  const path = SHOT_DIR ? `${SHOT_DIR}/${name}.png` : info.outputPath(`${name}.png`);
  if (full) await page.screenshot({ path });
  else await page.locator('#game canvas').screenshot({ path });
}

test('picker wipe: a frame frozen mid-animation is darker than the settled grid', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize(VIEW);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Pause the wipe the moment the grid is inserted (no timing race with the 200 ms animation).
  await page.addInitScript(`(() => {
    window.__wipe = 'none';
    new MutationObserver(() => {
      const g = document.querySelector('#arcadePick .heroGrid');
      if (!g || window.__wipe !== 'none') return;
      const a = g.getAnimations().find((x) => x.animationName === 'pickerWipe');
      if (!a) return;
      a.pause();
      a.currentTime = 100;
      window.__wipe = 'paused';
    }).observe(document, { childList: true, subtree: true });
  })()`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await expect(page.locator('#arcadePick .heroGrid .heroTile').first()).toBeVisible();
  expect(await page.evaluate(`window.__wipe`), 'the pickerWipe animation was never found on #arcadePick .heroGrid').toBe('paused');
  const mid = await page.evaluate<string>(`getComputedStyle(document.querySelector('#arcadePick .heroGrid')).filter`);
  expect(mid, 'mid-wipe filter should be a brightness() between 0.35 and 1').toMatch(/brightness\(0\.\d+\)/);
  await save(page, info, 'picker-wipe-mid', true);
  await page.evaluate(`document.querySelector('#arcadePick .heroGrid').getAnimations().forEach((a) => a.finish())`);
  expect(await page.evaluate<string>(`getComputedStyle(document.querySelector('#arcadePick .heroGrid')).filter`)).toBe('none');
  await save(page, info, 'picker-wipe-done', true);
  expect(errors).toEqual([]);
});

test('combo pop: the milestone pop peak frame', async ({ page }, info) => {
  test.slow();
  const errors = collectErrors(page);
  await page.setViewportSize(VIEW);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?ff=arenaDemo,arcade&manual=1&seed=7');
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  const foe = await page.evaluate<number>(`(() => {
    const a = window.__TTE__.arena;
    a.step(91);
    const [me, f] = a.characters();
    a.place(me.id, 700, 380, 0);
    a.place(f.id, 780, 380, 4);
    return f.id;
  })()`);
  // Hit until the counter shows `want` hits (one page round trip; SwiftShader frames are slow).
  const hitTo = (want: number): Promise<number> => page.evaluate<number>(`(async () => {
    const a = window.__TTE__.arena;
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const hp = () => a.characters().find((c) => c.id === ${String(foe)}).hp;
    const h0 = hp();
    for (let i = 0; i < 20 && hp() === h0; i++) a.step(1, [${String(CHARGE)}, 0]);
    const cycle = ${JSON.stringify(CYCLE)};
    let n = 0;
    for (let t = 0; t < 300; t++) {
      a.step(1, [cycle[t % cycle.length], 0]);
      await raf();
      const c = a.fx().comboBoxes.find((b) => b.team === 0);
      n = c ? c.hits : 0;
      if (n >= ${String(want)}) break;
    }
    return n;
  })()`);
  const n = await hitTo(3);
  let last = '';
  for (let i = 0; i < 40; i++) {
    const cam = JSON.stringify(await page.evaluate(`window.__TTE__.arena.camera()`));
    if (cam === last) break;
    last = cam;
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  }
  const dbg = await page.evaluate<string>(`JSON.stringify(window.__TTE__.arena.fx().comboBoxes.find((b) => b.team === 0))`);
  await save(page, info, 'combo-pop-peak', false);
  const c = JSON.parse(dbg) as { scale: number; popMax: number; hits: number };
  expect(n, 'the combo counter never reached 3 hits').toBeGreaterThanOrEqual(3);
  // The counter keeps room under the HUD ceiling for the pop (popMax was 1 at 1280x720: counter top 163 vs ceiling 161).
  expect(c.popMax, 'no room under the HUD ceiling for the combo pop').toBeGreaterThan(1);
  test.info().annotations.push({ type: 'pop', description: `scale=${String(c.scale)} popMax=${String(c.popMax)} hits=${String(c.hits)}` });
  expect(errors).toEqual([]);
});
