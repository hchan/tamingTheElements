import { expect, test } from '@playwright/test';
import { waitForArena } from './support/wait';

// Real-game shots of the four procedural ability fx (stuck-fx-procedural, view only): Talon Rake (Vortigal), Hurl Rock (Quarrak),
// Lure Orb (Glimmaw) and Hoof Crash (Nykra). The caster fires the ability at a foe in reach and one shot is taken a few ticks in.
const PRIMARY = 16;
const SECONDARY = 32;
const CASES: ReadonlyArray<{ name: string; hero: string; cmd: number; gap: number; tick: number }> = [
  { name: 'talon-rake', hero: 'vortigal', cmd: SECONDARY, gap: 70, tick: 3 },
  { name: 'hurl-rock', hero: 'quarrak', cmd: PRIMARY, gap: 500, tick: 8 },
  { name: 'lure-orb', hero: 'glimmaw', cmd: PRIMARY, gap: 500, tick: 8 },
  { name: 'hoof-crash', hero: 'nykra', cmd: PRIMARY, gap: 90, tick: 5 },
];

for (const c of CASES) {
  test(`${c.name} procedural fx renders`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?ff=arenaDemo,arcade,roster24&manual=1&seed=7&p1=${c.hero}&foe=pax`);
    await page.locator('#game canvas').waitFor();
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(91, [0, 0])');
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, 500, 380, 0); a.place(foe.id, ${String(500 + c.gap)}, 380, 4); })()`);
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(c.cmd)}, 0])`);
    await page.evaluate(`window.__TTE__.arena.step(${String(c.tick - 1)}, [0, 0])`);
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const fxCount = (): Promise<number> => page.evaluate<number>('Promise.all([window.__TTE__.arena.abilityFx(), window.__TTE__.arena.abilityMotion()]).then(([a, m]) => a.castFx + m.slashes + m.debris + m.shockwaves + m.lureRings)');
    expect(await fxCount(), 'cast fx live at the shot').toBeGreaterThan(0);
    const shot = await page.locator('#game canvas').screenshot({ path: `.scratch/procedural-fx/${c.name}.png` });
    expect(shot.length).toBeGreaterThan(2000);
    await info.attach(c.name, { body: shot, contentType: 'image/png' });
    // Stuck check: move the foe away, run on, and shoot again; the effect must have cleared.
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(foe.id, 900, 380, 4); a.step(150, [0, 0]); })()`);
    // The fx age in sim ticks (not wall-clock), so they clear on the first drawn frame after the steps; real frames still run for 2 s.
    await page.evaluate('new Promise((r) => { const t0 = performance.now(); const f = () => (performance.now() - t0 > 2000 ? r(0) : requestAnimationFrame(f)); f(); })');
    expect(await fxCount(), 'cast fx cleared after 150 ticks').toBe(0);
    const after = await page.locator('#game canvas').screenshot({ path: `.scratch/procedural-fx/${c.name}-after.png` });
    expect(after.length).toBeGreaterThan(2000);
    await info.attach(`${c.name}-after`, { body: after, contentType: 'image/png' });
    expect(errors).toEqual([]);
  });
}
