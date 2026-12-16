import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { SHOT_DIR, step } from './support/facing-shots';
import { mkdirSync } from 'node:fs';
import { frames, waitForArena } from './support/wait';

// Cross-up facing (ideas facing-view-draw-toward-foe, facing-view-crossup-shot-and-charge-flag): a stunned hero keeps its stale sim aim
// when the foe crosses over, but is drawn looking at the foe. Pax lays a trap, the AI foe is put on it (stunned, so it cannot re-aim),
// then Pax is put on each side of it in turn. Asserts the drawn side from the sheets probe; shots named stun-crossup-{left,right}.png
// (SHOT_DIR=<dir> saves them, else the test output dir) are judged by eye.
interface Drawn { id: number; frame: string; flipX: boolean }
const INTRO = 91;
const TRAP = 64; // Cmd.trap = 1 << 6

/** +1 drawn facing east, -1 west, 0 unknown: the baked dir letters of the frame name (`idle/NE#2`), mirrored by flipX. */
const sideOf = (d: Drawn): number => {
  const m = /\/(N|S)?(E|W)?#/.exec(d.frame);
  const s = m?.[2] === 'E' ? 1 : m?.[2] === 'W' ? -1 : 0;
  return d.flipX ? -s : s;
};

async function drawnFoe(page: Page, foeId: number): Promise<Drawn> {
  await frames(page);
  const s = await page.evaluate<{ characters: Drawn[] } | undefined>(`window.__TTE__.arena.sheets()`);
  const d = s?.characters.find((c) => c.id === foeId);
  expect(d, 'the foe is drawn').toBeDefined();
  return d as Drawn;
}

test('a stunned foe is drawn toward the hero after the hero crosses over', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade,cc#arcade`);
  await page.getByLabel('Your race').selectOption('pax');
  await page.getByLabel('AI race').selectOption('curomo');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  const card = page.getByRole('button', { name: 'Got it' });
  if (await card.isVisible()) await card.click();
  await step(page, INTRO);
  const place = (mx: number, fx: number): Promise<unknown> =>
    page.evaluate(`(() => { const a = window.__TTE__.arena; const [m, f] = a.characters(); a.place(m.id, ${String(mx)}, 360, 0); a.place(f.id, ${String(fx)}, 360, 4); })()`);
  const chars = await page.evaluate<{ id: number; team: number }[]>('window.__TTE__.arena.characters()');
  const foeId = chars.find((c) => c.team === 1)?.id ?? -1;
  expect(foeId).toBeGreaterThanOrEqual(0);
  // Pax lays a trap at 600, then the foe is put on it: a stun with no latch.
  await place(600, 1500);
  await step(page, 1, [TRAP, 0]);
  await step(page, 90);
  await place(1500, 600);
  await step(page, 6);
  const cc = (): Promise<{ heroes: { id: number; kind: string; parts: number }[] } | undefined> => page.evaluate(`window.__TTE__.arena.ccFx()`);
  const dir = SHOT_DIR ?? info.outputDir;
  mkdirSync(dir, { recursive: true });
  const shot = async (name: string): Promise<void> => {
    await frames(page);
    await page.locator('#game canvas').screenshot({ path: `${dir}/${name}.png` });
  };
  // The hero stands east of the stunned foe, then west of it, a tick after each move so the sim aim has had its chance to change.
  const sides: number[] = [];
  for (const [name, heroX] of [['right', 1000], ['left', 300]] as const) {
    await place(heroX, 600);
    await step(page, 2);
    await frames(page); // the CC view reads the tick once per rendered frame
    const heroes = (await cc())?.heroes ?? [];
    expect(heroes.some((h) => h.kind === 'reel' && h.parts > 0), `a stun is live with the hero on the ${name}: ${JSON.stringify(heroes)}`).toBe(true);
    await shot(`stun-crossup-${name}`);
    sides.push(sideOf(await drawnFoe(page, foeId)));
  }
  expect(sides, 'drawn east with the hero east, then west with the hero west').toEqual([1, -1]);
  expect(errors).toEqual([]);
  await page.evaluate(`window.__TTE__.settled()`);
});
