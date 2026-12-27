import { expect, test, type Page } from '@playwright/test';
import { waitForArena } from './support/wait';

// TEMPORARY short-lane picture spec for the dark Run cues; removed after the run.

const LEFT = 1 << 2;
const RIGHT = 1 << 3;
const PRIMARY = 1 << 4;
const SUPER = 1 << 13;
const RUN = 1 << 16;
const DIR = '.scratch/shots/run-cue';

type Variant = 'normal' | 'contrast' | 'reduced';
interface Slot { kind: string; note?: string; disabled?: boolean }

const step = (page: Page, n: number, p1 = 0, p2 = 0): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)}, [${String(p1)}, ${String(p2)}])`);
const frames = (page: Page): Promise<unknown> => page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const runSlot = async (page: Page): Promise<Slot | undefined> => {
  await frames(page);
  return (await page.evaluate<Slot[]>(`window.__TTE__.arena.actionSlots()`)).find((s) => s.kind === 'run');
};

async function demo(page: Page, v: Variant, tmprun: string, p1x: number, p2x: number, hero = 'fiara', foe = 'brazgor', y = 360): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ contrast: v === 'contrast' ? 'more' : 'no-preference', reducedMotion: v === 'reduced' ? 'reduce' : 'no-preference' });
  await page.goto(`/?ff=arenaDemo,arcade&hero=${hero}&foe=${foe}&manual=1&seed=7&tmprun=${tmprun}`);
  await page.locator('#game canvas').waitFor();
  await waitForArena(page);
  await step(page, 91);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; const [me, foe] = a.characters(); a.place(me.id, ${String(p1x)}, ${String(y)}, 0); a.place(foe.id, ${String(p2x)}, ${String(y)}, 4); })()`);
  await step(page, 30);
}

async function shot(page: Page, name: string): Promise<void> {
  const slot = await runSlot(page);
  const pops = await page.evaluate<unknown>(`window.__TTE__.arena.defence()?.pops`);
  console.log(`SHOT ${name} run=${JSON.stringify(slot)} pops=${JSON.stringify(pops)}`);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

/** The foe attacks until P1 is stunned. */
async function stun(page: Page): Promise<void> {
  for (let i = 0; i < 300; i++) {
    await step(page, 1, 0, i % 6 === 0 ? PRIMARY : 0);
    const note = (await runSlot(page))?.note ?? '';
    if (/stunned|break free/.test(note)) return;
  }
  throw new Error('never stunned');
}

for (const v of ['normal', 'contrast', 'reduced'] as const) {
  test(`boosted run towards and away, ${v}`, async ({ page }) => {
    // A melee hero runs towards the foe, a ranged one away from it.
    // High on the floor, clear of the rock patches, which would stop the hero.
    await demo(page, v, 'boost', 200, 950, 'brazgor', 'fiara', 150);
    await step(page, 3, RIGHT);
    await step(page, 1, RIGHT | RUN);
    await step(page, 18, RIGHT);
    const before = await page.evaluate<string>(`JSON.stringify(window.__TTE__.arena.characters())`);
    await step(page, 1, RIGHT);
    console.log(`MOVE ${before} -> ${await page.evaluate<string>(`JSON.stringify(window.__TTE__.arena.characters())`)}`);
    await shot(page, `boost-towards-${v}`);
    await demo(page, v, 'boost', 800, 1000);
    await step(page, 3, LEFT);
    await step(page, 1, LEFT | RUN);
    await step(page, 22, LEFT);
    await shot(page, `boost-away-${v}`);
  });

  test(`stun ready and the break, ${v}`, async ({ page }) => {
    await demo(page, v, 'break,ready', 600, 690);
    await stun(page);
    await step(page, 12);
    await shot(page, `stun-ready-${v}`);
    await step(page, 1, RUN);
    await step(page, 4);
    await shot(page, `break-early-${v}`);
    await step(page, 9);
    await shot(page, `break-late-${v}`);
  });

  test(`a Super stun cannot be broken, ${v}`, async ({ page }) => {
    await demo(page, v, 'break,ready', 600, 720);
    await page.evaluate(`window.__TTE__.arena.setMeter(1, 3000)`);
    await step(page, 1, 0, SUPER);
    let found = false;
    for (let i = 0; i < 400 && !found; i++) {
      await step(page, 2);
      found = /stunned|break free/.test((await runSlot(page))?.note ?? '');
    }
    expect(found, 'stunned by the Super').toBe(true);
    await step(page, 1, RUN);
    await step(page, 6);
    await shot(page, `super-stun-${v}`);
  });
}

test('flags off: a run draws no cue', async ({ page }) => {
  await demo(page, 'normal', '', 200, 950);
  await step(page, 3, RIGHT);
  await step(page, 1, RIGHT | RUN);
  await step(page, 22, RIGHT);
  await shot(page, 'flags-off-run');
});
