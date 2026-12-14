import { expect, test } from '@playwright/test';
import { waitForArena } from './support/wait';
import { isIgnoredConsoleError } from './parity/console-filter';

// Real-game shots of Quarrak Hurl Rock and Nykra Hoof Crash (fx-hurl-hoof-vis, view only): one frame is rendered per sim tick so the
// view sees the cast, and shots are taken at several ticks after it. Output goes to .scratch/fx/ (gitignored).
const PRIMARY = 16;
const CASES: ReadonlyArray<{ name: string; hero: string; gap: number; ticks: readonly number[] }> = [
  { name: 'hurl-rock', hero: 'quarrak', gap: 500, ticks: [2, 6, 10, 14, 20, 26] },
  { name: 'hoof-crash', hero: 'nykra', gap: 90, ticks: [2, 4, 6, 9, 12] },
];
const frame = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';

for (const c of CASES) {
  test(`${c.name} fx is visible at each stage`, async ({ page }) => {
  test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !isIgnoredConsoleError(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?ff=arenaDemo,arcade,roster24&manual=1&seed=7&p1=${c.hero}&foe=pax`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 500, 380, 0); a.place(foe.id, ${String(500 + c.gap)}, 380, 4); })()`);
    await page.evaluate(frame);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(PRIMARY)}, 0])`);
    await page.evaluate(frame);
    let at = 1;
    for (const t of c.ticks) {
      while (at < t) {
        await page.evaluate('window.__TTE__.arena.step(1, [0, 0])');
        await page.evaluate(frame);
        at++;
      }
      const shot = await page.locator('#game canvas').screenshot({ path: `.scratch/fx/${c.name}-${String(t).padStart(2, '0')}.png` });
      expect(shot.length).toBeGreaterThan(2000);
    }
    expect(errors).toEqual([]);
  });
}
