import { expect, test, type Page } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// qa-r118 / idea-b102: a fighter standing in a hazard lane dims the lane chevrons (src/game/fx/hazard-foe-overlap.ts). Shots with and
// without the foe in the lane go to the test output dir for review; the assertion is that the warning marker stays up with the foe in it.
const WEATHER = 1 << 14;
const INTRO = 91;
const CASES: ReadonlyArray<readonly [string, string, number]> = [['water', 'curomo', 2], ['air', 'echo', 4]];
interface Marker { kind: number; phase: 'warn' | 'active'; x: number; y: number; w: number; h: number; chip?: { rect: Box; foes: Box[] } }
interface Box { x: number; y: number; w: number; h: number }

const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const hazard = async (page: Page): Promise<Marker | undefined> => {
  await frames(page);
  return (await page.evaluate<readonly Marker[] | undefined>('window.__TTE__.arena.hazard()'))?.[0];
};

for (const [element, hero, stage] of CASES) {
  test(`the ${element} lane chevrons dim under a fighter standing in the lane`, async ({ page }, info) => {
    test.setTimeout(180_000); // SwiftShader shots pass in 20-60 s alone, over 60 s under full-suite load
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption(hero);
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)}, [0, 0])`);
    await page.evaluate('window.__TTE__.arena.setWeatherCharge(0, 1000)');
    await page.evaluate(`window.__TTE__.arena.step(1, [${String(WEATHER)}, 0])`);
    await page.evaluate('window.__TTE__.arena.step(60, [0, 0])');
    let m: Marker | undefined;
    for (let i = 0; i < 160 && !(m?.kind === stage && m.phase === 'warn'); i++) {
      m = await hazard(page);
      if (!(m?.kind === stage && m.phase === 'warn')) await page.evaluate('window.__TTE__.arena.step(10, [0, 0])');
    }
    if (m?.phase !== 'warn') throw new Error('no hazard warning');
    await page.evaluate('window.__TTE__.arena.step(25, [0, 0])');
    await frames(page);
    await page.locator('#game canvas').screenshot({ path: info.outputPath(`foe-overlap-${element}-empty.png`) });
    const lane = (await hazard(page)) ?? m;
    await page.evaluate(`(() => { const a = window.__TTE__.arena; const [, foe] = a.characters(); a.place(foe.id, ${String(Math.round(lane.x + lane.w / 2))}, ${String(Math.round(lane.y + lane.h / 2))}, 4); })()`);
    await frames(page);
    const placed = await hazard(page);
    expect(placed?.kind).toBe(stage);
    // The gust chip label (chipClearY/chipClearX) must clear every fighter's padded box, not just look clear in the shot.
    if (placed?.chip) {
      const c = placed.chip.rect;
      const hits = placed.chip.foes.filter((r) => c.x + c.w > r.x && c.x < r.x + r.w && c.y + c.h > r.y && c.y < r.y + r.h);
      expect(hits).toEqual([]);
    } else if (stage === 4) throw new Error('gust warning chip not reported by the probe');
    expect((await page.locator('#game canvas').screenshot({ path: info.outputPath(`foe-overlap-${element}-foe.png`) })).length).toBeGreaterThan(2000);
    expect(errors).toEqual([]);
  });
}
