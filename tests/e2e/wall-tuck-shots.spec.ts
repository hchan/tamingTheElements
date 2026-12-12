import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// opaque-bbox-tuck: real-game look at a fighter pressed against each wall (boxed frames). The shots are attached to the result
// (test-results/ of the run); the box edge must sit on the wall (no clip past it, no gap wider than a few px).
interface WallRow { id: number; boxL: number; boxR: number }
for (const [name, meX, meDir, foeX, foeDir] of [['left', 0, 0, 260, 4], ['right', 1840, 4, 1580, 0]] as const) {
  test(`a hero pressed at the ${name} wall shows no gap or clip (opaque-bbox-tuck)`, async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(91)`);
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(meX)}, 380, ${String(meDir)}); a.place(foe.id, ${String(foeX)}, 380, ${String(foeDir)}); a.setHp(me.id, me.maxHp); })()`);
    await page.evaluate(`window.__TTE__.arena.stepLive(2)`);
    await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const me = await page.evaluate<number>(`window.__TTE__.arena.characters()[0].id`);
    const sheets = await page.evaluate<{ characters: WallRow[] } | undefined>(`window.__TTE__.arena.sheets()`);
    const row = sheets?.characters.find((r) => r.id === me);
    // measure before the shot: one page.screenshot takes about 11 s on the SwiftShader PC (measured 2026-12-12) and the live sim moves the hero meanwhile
    expect(row, 'sheet row').toBeDefined();
    const edge = name === 'left' ? (row?.boxL ?? 999) : 1920 - (row?.boxR ?? -999);
    await testInfo.attach(`wall-${name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(edge, `${name} box edge distance from the wall`).toBeGreaterThanOrEqual(-0.5);
    expect(edge, `${name} gap ${JSON.stringify(row)}`).toBeLessThanOrEqual(8);
    expect(errors).toEqual([]);
  });
}
